// Document templates, field placement, send snapshots, and stamped PDFs.
// Owner-only admin routes check agrIsOwner before any template or field query.

const AGR_DOC_KINDS = ['vendor', 'base', 'full', 'premier'];
const AGR_DOC_ROLES = ['customer', 'matt', 'adam', 'sender'];
const AGR_DOC_TYPES = ['signature', 'initials', 'date', 'name', 'text', 'checkbox', 'dropdown', 'radio', 'file'];
const AGR_ROLE_COLORS = { customer: '#e07a2f', matt: '#2f6fed', adam: '#7a4fd6', sender: '#5c5852' };
const AGR_MERGE_VARS = ['customer_name', 'business_name', 'email', 'phone', 'social_handle', 'plan_name', 'setup_price', 'monthly_price', 'effective_date'];

async function agrEnsureDocs(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agreement_doc_templates (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL, pdf_key TEXT NOT NULL, page_count INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1, source TEXT NOT NULL DEFAULT 'upload', created_by TEXT, created_at TEXT, updated_at TEXT)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agreement_template_fields (id INTEGER PRIMARY KEY AUTOINCREMENT, template_id INTEGER NOT NULL, page INTEGER NOT NULL, field_type TEXT NOT NULL, role TEXT NOT NULL, required INTEGER NOT NULL DEFAULT 1, merge_var TEXT, cover_text INTEGER NOT NULL DEFAULT 0, x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL NOT NULL, label TEXT, created_at TEXT)`).run();
  try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN doc_template_id INTEGER').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN doc_snapshot_json TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN field_values_json TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_doc_templates ADD COLUMN require_approval INTEGER NOT NULL DEFAULT 0').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_doc_templates ADD COLUMN roles_json TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_template_fields ADD COLUMN access TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_template_fields ADD COLUMN placeholder TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_template_fields ADD COLUMN date_format TEXT').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_template_fields ADD COLUMN autofill_signed INTEGER NOT NULL DEFAULT 1').run(); } catch (_) {}
  try { await env.DB.prepare('ALTER TABLE agreement_template_fields ADD COLUMN field_key TEXT').run(); } catch (_) {}
  for (const col of ['approval_status TEXT', 'approval_note TEXT', 'email_subject TEXT', 'email_message TEXT', 'allow_download INTEGER NOT NULL DEFAULT 1', 'email_pdf_on_complete INTEGER NOT NULL DEFAULT 1', 'document_type TEXT', 'counterparty_name TEXT', 'agreement_date TEXT', 'expiration_date TEXT', 'variables_json TEXT']) {
    try { await env.DB.prepare('ALTER TABLE agreement_deals ADD COLUMN ' + col).run(); } catch (_) {}
  }
}

function agrDocKind(planKey) {
  if (planKey === 'vendor' || planKey === 'base' || planKey === 'full' || planKey === 'premier') return planKey;
  return '';
}
function agrDocRoleForSign(role) {
  if (role === 'matt' || role === 'adam') return role;
  return 'customer';
}
function agrSnapshot(deal) {
  if (!deal || !deal.doc_snapshot_json) return null;
  try { return JSON.parse(deal.doc_snapshot_json); } catch (_) { return null; }
}
function agrMergeValues(deal, plan) {
  return {
    customer_name: deal.customer_name || '',
    business_name: deal.business_name || '',
    email: deal.customer_email || '',
    phone: deal.customer_phone || '',
    social_handle: deal.social_handle || '',
    plan_name: plan && plan.name ? plan.name : '',
    setup_price: agrMoney(deal.setup_cents),
    monthly_price: agrMoney(deal.monthly_cents),
    effective_date: agrSignDate(deal._effective || deal.signed_at),
  };
}
async function agrPdfPageCount(bytes) {
  const doc = await PDFDocument.load(bytes);
  return doc.getPageCount();
}
async function agrPdfPageSize(bytes) {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(0);
  const size = page.getSize();
  return { width: size.width, height: size.height, pages: doc.getPageCount() };
}
function agrPageImageKey(templateId, page) {
  return 'templates/' + templateId + '/page-' + page + '.jpg';
}
async function agrLoadMupdf() {
  try {
    const load = new Function('return import("mupdf")');
    return await load();
  } catch (_) {
    return null;
  }
}
async function agrRenderPdfPages(bytes) {
  const mupdf = await agrLoadMupdf();
  if (!mupdf) return null;
  const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const pdf = mupdf.Document.openDocument(raw, 'application/pdf');
  const pages = [];
  for (let i = 0; i < pdf.countPages(); i++) {
    const page = pdf.loadPage(i);
    const bounds = page.getBounds();
    const pdfWidth = Math.max(1, bounds[2] - bounds[0]);
    const scale = 816 / pdfWidth;
    const pix = page.toPixmap(mupdf.Matrix.scale(scale, scale), mupdf.ColorSpace.DeviceRGB, false, true);
    const jpeg = pix.asJPEG(82);
    pages.push({ page: i + 1, bytes: jpeg instanceof Uint8Array ? jpeg : new Uint8Array(jpeg), width: pix.getWidth(), height: pix.getHeight(), pdfWidth, pdfHeight: Math.max(1, bounds[3] - bounds[1]) });
  }
  return pages;
}
async function agrPrerenderTemplate(env, templateId, pdfBytes) {
  const pages = await agrRenderPdfPages(pdfBytes);
  if (!pages || !pages.length) return null;
  for (const page of pages) await agrStoreFile(env, agrPageImageKey(templateId, page.page), page.bytes, 'image/jpeg');
  return { page_width: pages[0].width, page_height: pages[0].height, pdf_width: pages[0].pdfWidth, pdf_height: pages[0].pdfHeight, page_count: pages.length };
}
async function agrTemplateHasPages(env, templateId, pageCount) {
  const file = await agrLoadFile(env, agrPageImageKey(templateId, 1));
  return !!(file && file.body) && pageCount > 0;
}
async function agrActiveDocTemplate(env, kind) {
  return env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE kind = ? AND active = 1 ORDER BY version DESC, id DESC LIMIT 1').bind(kind).first();
}
async function agrTemplateFields(env, templateId) {
  return (await env.DB.prepare('SELECT * FROM agreement_template_fields WHERE template_id = ? ORDER BY page ASC, id ASC').bind(templateId).all()).results || [];
}
async function agrAutoPlaceFields(env, templateId, bytes, kind) {
  let lines = [];
  try { lines = await agrPdfTextLines(bytes); } catch (_) { lines = []; }
  if (!lines || !lines.length) return [];
  const fields = agrDetectFieldsFromLines(lines, kind);
  if (fields.length) await agrSaveFields(env, templateId, fields);
  return fields;
}
function agrDefaultFields(kind, pageCount) {
  const last = Math.max(1, pageCount);
  const fields = [];
  const add = (page, field_type, role, x, y, w, h, extra) => fields.push(Object.assign({ page, field_type, role, required: 1, merge_var: '', cover_text: 0, x, y, w, h, label: '' }, extra || {}));
  for (let page = 1; page <= pageCount; page++) {
    add(page, 'initials', 'customer', 500, 28, 54, 22, { label: 'Initials' });
    if (kind === 'vendor') {
      add(page, 'initials', 'matt', 400, 28, 40, 22, { label: 'Matt initials' });
      add(page, 'initials', 'adam', 448, 28, 40, 22, { label: 'Adam initials' });
    }
  }
  add(last, 'signature', 'customer', 58, 150, 200, 36, { label: 'Signature' });
  add(last, 'name', 'customer', 58, 128, 200, 16, { label: 'Full name', required: 0 });
  add(last, 'date', 'customer', 280, 128, 140, 16, { label: 'Date signed', required: 0 });
  if (kind === 'vendor') {
    add(last, 'signature', 'matt', 58, 250, 200, 36, { label: 'Matthew Morrow signature' });
    add(last, 'date', 'matt', 280, 228, 140, 16, { label: 'Matt date', required: 0 });
    add(last, 'signature', 'adam', 58, 340, 200, 36, { label: 'Adam Vanderloop signature' });
    add(last, 'date', 'adam', 280, 318, 140, 16, { label: 'Adam date', required: 0 });
  }
  add(1, 'text', 'sender', 58, 700, 220, 16, { label: 'Customer name', merge_var: 'customer_name', required: 0, cover_text: 1 });
  return fields;
}
async function agrSaveFields(env, templateId, fields) {
  await env.DB.prepare('DELETE FROM agreement_template_fields WHERE template_id = ?').bind(templateId).run();
  const now = agrNow();
  for (const f of fields) {
    await env.DB.prepare(`INSERT INTO agreement_template_fields (template_id, page, field_type, role, required, merge_var, cover_text, x, y, w, h, label, created_at, access, placeholder, date_format, autofill_signed, field_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(templateId, f.page, f.field_type, f.role, f.required ? 1 : 0, f.merge_var || '', f.cover_text ? 1 : 0, f.x, f.y, f.w, f.h, f.label || '', now, f.access || 'required', f.placeholder || '', f.date_format || 'MM / DD / YYYY', f.autofill_signed === 0 ? 0 : 1, f.field_key || '').run();
  }
}
async function agrEnsureGeneratedTemplate(env, kind, plan) {
  const existing = await agrActiveDocTemplate(env, kind);
  if (existing) return existing;
  const vendor = kind === 'vendor';
  const tpl = await agrTemplate(env, vendor ? { plan_key: 'vendor' } : { plan_key: kind });
  const sample = {
    public_id: 'template',
    customer_name: 'Customer',
    business_name: 'Business',
    customer_email: 'customer@example.com',
    customer_phone: '',
    social_handle: vendor ? '@brand' : '',
    plan_key: kind,
    setup_cents: plan && plan.setup_cents || 0,
    monthly_cents: plan && plan.monthly_cents || 0,
    rendered_html: agrFill(tpl.body, {
      customer_name: 'Customer', business_name: 'Business', customer_email: 'customer@example.com', customer_phone: '', social_handle: vendor ? '@brand' : '',
      plan_key: kind, setup_cents: plan && plan.setup_cents || 0, monthly_cents: plan && plan.monthly_cents || 0,
    }, plan || { name: kind, includes: '' }),
  };
  const pdf = await agrBuildPdf(sample, plan || { name: kind });
  const pages = await agrPdfPageCount(pdf);
  const key = 'templates/generated-' + kind + '-' + agrToken().slice(0, 10) + '.pdf';
  await agrStoreFile(env, key, pdf, 'application/pdf');
  const now = agrNow();
  const ins = await env.DB.prepare(`INSERT INTO agreement_doc_templates (name, kind, pdf_key, page_count, version, active, source, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1, 'generated', 'system', ?, ?)`)
    .bind((vendor ? 'Vendor Creator Agreement' : (plan && plan.name) || kind) + ' base', kind, key, pages, now, now).run();
  const id = ins.meta.last_row_id;
  const detected = await agrAutoPlaceFields(env, id, pdf, kind);
  const hasCustomerSign = detected.some((f) => f.role === 'customer' && f.field_type === 'signature');
  if (!hasCustomerSign) await agrSaveFields(env, id, detected.concat(agrDefaultFields(kind, pages)));
  await agrPrerenderTemplate(env, id, pdf);
  return env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE id = ?').bind(id).first();
}
async function agrSnapshotDeal(env, dealId, plan) {
  const deal = await agrDealById(env, dealId);
  const kind = agrDocKind(deal.plan_key);
  const tpl = await agrEnsureGeneratedTemplate(env, kind, plan);
  const fields = await agrTemplateFields(env, tpl.id);
  const needsSign = fields.some((f) => f.role === 'customer' && f.field_type === 'signature' && Number(f.required));
  if (!needsSign) return { ok: false, error: 'Place a required customer signature field on the document template before sending.' };
  if (kind === 'vendor') {
    const matt = fields.some((f) => f.role === 'matt' && f.field_type === 'signature' && Number(f.required));
    const adam = fields.some((f) => f.role === 'adam' && f.field_type === 'signature' && Number(f.required));
    if (!matt || !adam) return { ok: false, error: 'Place required signature fields for Matthew Morrow and Adam Vanderloop before sending.' };
  }
  const pdfFile = await agrLoadFile(env, tpl.pdf_key);
  const pdfBytes = pdfFile && pdfFile.body ? (pdfFile.body instanceof Uint8Array ? pdfFile.body : new Uint8Array(pdfFile.body)) : null;
  if (pdfBytes && !(await agrTemplateHasPages(env, tpl.id, tpl.page_count))) await agrPrerenderTemplate(env, tpl.id, pdfBytes);
  const size = pdfBytes ? await agrPdfPageSize(pdfBytes) : { width: 612, height: 792 };
  const snap = {
    template_id: tpl.id,
    version: tpl.version,
    pdf_key: tpl.pdf_key,
    page_count: tpl.page_count,
    pdf_width: size.width,
    pdf_height: size.height,
    page_image: true,
    kind,
    fields: fields.map((f) => ({ id: f.id, page: f.page, field_type: f.field_type, role: f.role, required: Number(f.required), merge_var: f.merge_var || '', cover_text: Number(f.cover_text), x: f.x, y: f.y, w: f.w, h: f.h, label: f.label || '' })),
    values: agrMergeValues(deal, plan),
  };
  await env.DB.prepare('UPDATE agreement_deals SET doc_template_id = ?, doc_snapshot_json = ?, updated_at = ? WHERE id = ?').bind(tpl.id, JSON.stringify(snap), agrNow(), dealId).run();
  return { ok: true, snap };
}
function agrFieldValue(field, deal, role, values) {
  if (field.field_type === 'date') {
    if (field.role === 'matt') return agrSignDate(deal._signs && deal._signs.matt && deal._signs.matt.signed_at);
    if (field.role === 'adam') return agrSignDate(deal._signs && deal._signs.adam && deal._signs.adam.signed_at);
    if (field.role === 'customer') return agrSignDate(deal.signed_at);
    return values.effective_date || '';
  }
  if (field.field_type === 'name') {
    if (field.role === 'matt') return (deal._signs && deal._signs.matt && deal._signs.matt.signer_name) || 'Matthew Morrow';
    if (field.role === 'adam') return (deal._signs && deal._signs.adam && deal._signs.adam.signer_name) || 'Adam Vanderloop';
    return deal.signer_name || deal.customer_name || '';
  }
  if (field.field_type === 'text' || field.role === 'sender') {
    const key = field.merge_var || '';
    return key && values[key] != null ? String(values[key]) : '';
  }
  if (field.field_type === 'checkbox') return 'Yes';
  return '';
}
function agrRoleImage(deal, role, kind) {
  if (kind === 'signature') {
    if (role === 'matt') return deal._signs && deal._signs.matt && deal._signs.matt.signature_png;
    if (role === 'adam') return deal._signs && deal._signs.adam && deal._signs.adam.signature_png;
    return deal.signature_png;
  }
  if (role === 'matt') return deal._signs && deal._signs.matt && deal._signs.matt.initials_png;
  if (role === 'adam') return deal._signs && deal._signs.adam && deal._signs.adam.initials_png;
  return deal.initials_png;
}
async function agrStampPdf(env, deal, plan) {
  const snap = agrSnapshot(deal);
  if (!snap) return agrBuildPdf(deal, plan);
  await agrAttachSigns(env, deal);
  const file = await agrLoadFile(env, snap.pdf_key);
  const raw = file && file.body ? (file.body instanceof Uint8Array ? file.body : new Uint8Array(file.body)) : null;
  if (!raw) throw new Error('The agreement document is missing.');
  const doc = await PDFDocument.load(raw);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const values = Object.assign({}, snap.values || {}, agrMergeValues(deal, plan));
  const pages = doc.getPages();
  for (const field of snap.fields || []) {
    const page = pages[Number(field.page) - 1];
    if (!page) continue;
    const x = Number(field.x) || 0;
    let y = Number(field.y) || 0;
    let w = Number(field.w) || 40;
    let h = Number(field.h) || 16;
    if (field.field_type === 'signature' || field.field_type === 'initials') {
      const png = agrRoleImage(deal, field.role, field.field_type);
      const bytes = agrPdfPngBytes(png);
      if (!bytes) continue;
      try {
        const cropped = await agrCropInkPng(bytes);
        const img = await doc.embedPng(cropped || bytes);
        const pageH = page.getHeight();
        if (field.field_type === 'initials') {
          const maxH = Math.max(8, Math.min(18, h, pageH - y - 2));
          const minH = Math.min(14, maxH);
          let scale = Math.min(maxH / img.height, w / img.width);
          let dw = img.width * scale;
          let dh = img.height * scale;
          if (dh < minH && img.height > 0) {
            const grow = minH / dh;
            if (dw * grow <= w && dh * grow <= maxH) {
              dw *= grow;
              dh *= grow;
            }
          }
          dw = Math.min(w, Math.max(8, dw));
          dh = Math.min(maxH, Math.max(8, dh));
          page.drawImage(img, { x, y: Math.max(2, y), width: dw, height: dh });
          continue;
        }
        const minH = 24;
        const maxH = 36;
        const room = Math.max(minH, Math.min(maxH, pageH - y - 2));
        let dh = Math.min(maxH, Math.max(minH, h, room));
        dh = Math.min(dh, room);
        let scale = dh / img.height;
        let dw = img.width * scale;
        const maxW = Math.max(w, 150);
        if (dw > maxW) {
          scale = maxW / img.width;
          dw = maxW;
          dh = img.height * scale;
        }
        if (dh < minH && img.height > 0) {
          const grow = minH / dh;
          if (dw * grow <= maxW) {
            dw *= grow;
            dh = minH;
          }
        }
        dw = Math.max(8, dw);
        dh = Math.max(8, dh);
        page.drawImage(img, { x, y: Math.max(2, y), width: dw, height: dh });
      } catch (_) {}
      continue;
    }
    if (field.field_type === 'name' && (field.role === 'matt' || field.role === 'adam')) continue;
    if (field.field_type === 'text' && field.merge_var === 'customer_name' && (snap.fields || []).some((other) => other.field_type === 'name' && other.role === 'customer' && Number(other.page) === Number(field.page))) continue;
    const text = agrPdfSafe(agrFieldValue(field, deal, field.role, values));
    if (!text || text === '______________') continue;
    if (Number(field.cover_text)) {
      const pad = 2;
      page.drawRectangle({ x: x - pad, y: y - pad, width: w + pad * 2, height: h + pad * 2, color: rgb(1, 1, 1) });
      const size = Math.max(8, Math.min(12, h - 2));
      page.drawText(text.slice(0, 80), { x, y: y + 1, size, font, color: rgb(0.08, 0.08, 0.07) });
      continue;
    }
    const size = Math.max(8, Math.min(12, h - 2));
    page.drawText(text.slice(0, 80), { x: x + 2, y: y + 3, size, font, color: rgb(0.08, 0.08, 0.07) });
  }
  const stamped = await doc.save({ useObjectStreams: false });
  const pdfHash = await agrSha256Bytes(stamped);
  const cert = await PDFDocument.create();
  const certFont = await cert.embedFont(StandardFonts.Helvetica);
  const certBold = await cert.embedFont(StandardFonts.HelveticaBold);
  const page = cert.addPage([612, 792]);
  let y = 730;
  page.drawText('Certificate of completion', { x: 58, y, size: 16, font: certBold });
  y -= 28;
  const rawLines = [
    'Deal: ' + (deal.public_id || ''),
    'Signer: ' + (deal.signer_name || ''),
    'Signed at: ' + agrPdfEt(deal.signed_at),
    agrIsVendor(deal) ? 'Matthew Morrow signed at: ' + agrPdfEt(deal._signs && deal._signs.matt && deal._signs.matt.signed_at) : '',
    agrIsVendor(deal) ? 'Adam Vanderloop signed at: ' + agrPdfEt(deal._signs && deal._signs.adam && deal._signs.adam.signed_at) : '',
    'IP address: ' + (deal.signer_ip || ''),
    'Consent: ' + (deal.consent_text || ''),
    'Consent recorded at: ' + agrPdfEt(deal.consent_at),
    'SHA-256 of the signed document: ' + pdfHash,
  ].filter(Boolean);
  const lines = [];
  for (const line of rawLines) {
    const safe = agrPdfSafe(line);
    for (let i = 0; i < safe.length; i += 88) lines.push(safe.slice(i, i + 88));
  }
  for (const line of lines) {
    page.drawText(line, { x: 58, y, size: 10, font: certFont });
    y -= 16;
  }
  const certBytes = await cert.save({ useObjectStreams: false });
  const out = await PDFDocument.create();
  const a = await PDFDocument.load(stamped);
  const b = await PDFDocument.load(certBytes);
  const copiedA = await out.copyPages(a, a.getPageIndices());
  copiedA.forEach((p) => out.addPage(p));
  const copiedB = await out.copyPages(b, b.getPageIndices());
  copiedB.forEach((p) => out.addPage(p));
  return out.save({ useObjectStreams: false });
}
async function agrInflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function agrDeflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function agrPngCrc(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function agrPngChunk(type, data) {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out[4] = type.charCodeAt(0); out[5] = type.charCodeAt(1); out[6] = type.charCodeAt(2); out[7] = type.charCodeAt(3);
  out.set(data, 8);
  const crcBytes = out.subarray(4, 8 + data.length);
  view.setUint32(8 + data.length, agrPngCrc(crcBytes));
  return out;
}
async function agrCropInkPng(bytes) {
  if (!bytes || bytes.length < 24 || bytes[0] !== 137) return bytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0, height = 0, depth = 0, color = 0, interlace = 0;
  const idat = [];
  while (offset + 8 <= bytes.length) {
    const len = view.getUint32(offset);
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const data = bytes.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      depth = data[8]; color = data[9]; interlace = data[12];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    offset += 12 + len;
  }
  if (depth !== 8 || interlace !== 0 || (color !== 2 && color !== 6) || !width || !height) return bytes;
  const bpp = color === 6 ? 4 : 3;
  const raw = await agrInflate(concatBytes(idat));
  const stride = width * bpp;
  const pixels = new Uint8Array(height * stride);
  let src = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[src++];
    const row = raw.subarray(src, src + stride);
    src += stride;
    const dest = pixels.subarray(y * stride, y * stride + stride);
    const prev = y ? pixels.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? dest[i - bpp] : 0;
      const up = prev ? prev[i] : 0;
      const upLeft = prev && i >= bpp ? prev[i - bpp] : 0;
      let val = row[i];
      if (filter === 1) val = (val + left) & 255;
      else if (filter === 2) val = (val + up) & 255;
      else if (filter === 3) val = (val + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upLeft);
        val = (val + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft)) & 255;
      }
      dest[i] = val;
    }
  }
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * bpp;
      const alpha = bpp === 4 ? pixels[i + 3] : 255;
      const ink = alpha > 20 && (pixels[i] < 245 || pixels[i + 1] < 245 || pixels[i + 2] < 245);
      if (!ink) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX) return bytes;
  minX = Math.max(0, minX - 2); minY = Math.max(0, minY - 2);
  maxX = Math.min(width - 1, maxX + 2); maxY = Math.min(height - 1, maxY + 2);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  if (cw >= width - 2 && ch >= height - 2) return bytes;
  const outStride = cw * 4;
  const filtered = new Uint8Array(ch * (outStride + 1));
  for (let y = 0; y < ch; y++) {
    const rowStart = y * (outStride + 1);
    filtered[rowStart] = 0;
    for (let x = 0; x < cw; x++) {
      const si = ((minY + y) * width + (minX + x)) * bpp;
      const di = rowStart + 1 + x * 4;
      filtered[di] = pixels[si];
      filtered[di + 1] = pixels[si + 1];
      filtered[di + 2] = pixels[si + 2];
      filtered[di + 3] = bpp === 4 ? pixels[si + 3] : (pixels[si] > 245 && pixels[si + 1] > 245 && pixels[si + 2] > 245 ? 0 : 255);
    }
  }
  const ihdr = new Uint8Array(13);
  const ih = new DataView(ihdr.buffer);
  ih.setUint32(0, cw); ih.setUint32(4, ch);
  ihdr[8] = 8; ihdr[9] = 6;
  const compressed = await agrDeflate(filtered);
  const parts = [bytes.subarray(0, 8), agrPngChunk('IHDR', ihdr), agrPngChunk('IDAT', compressed), agrPngChunk('IEND', new Uint8Array(0))];
  return concatBytes(parts);
}
function concatBytes(parts) {
  const size = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

async function agrSha256Bytes(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function agrRoleSigned(deal, role) {
  if (role === 'matt') return !!(deal._signs && deal._signs.matt && deal._signs.matt.signed_at);
  if (role === 'adam') return !!(deal._signs && deal._signs.adam && deal._signs.adam.signed_at);
  return !!deal.signed_at;
}
function agrRolePng(deal, role, kind) {
  return agrRoleImage(deal, role === 'customer' ? 'customer' : role, kind);
}
async function agrCropDataUrl(dataUrl) {
  const bytes = agrPdfPngBytes(dataUrl);
  if (!bytes) return dataUrl;
  try {
    const cropped = await agrCropInkPng(bytes);
    if (!cropped || cropped === bytes) return dataUrl;
    return 'data:image/png;base64,' + agrB64(cropped);
  } catch (_) {
    return dataUrl;
  }
}
async function agrCropDealImages(deal) {
  if (!deal) return deal;
  if (deal.signature_png) deal.signature_png = await agrCropDataUrl(deal.signature_png);
  if (deal.initials_png) deal.initials_png = await agrCropDataUrl(deal.initials_png);
  if (deal._signs && deal._signs.matt) {
    if (deal._signs.matt.signature_png) deal._signs.matt.signature_png = await agrCropDataUrl(deal._signs.matt.signature_png);
    if (deal._signs.matt.initials_png) deal._signs.matt.initials_png = await agrCropDataUrl(deal._signs.matt.initials_png);
  }
  if (deal._signs && deal._signs.adam) {
    if (deal._signs.adam.signature_png) deal._signs.adam.signature_png = await agrCropDataUrl(deal._signs.adam.signature_png);
    if (deal._signs.adam.initials_png) deal._signs.adam.initials_png = await agrCropDataUrl(deal._signs.adam.initials_png);
  }
  return deal;
}
function agrRecipientList(deal) {
  const people = [{
    role: 'customer',
    initials: agrInitialsFromName(deal.signer_name || deal.customer_name) || 'CR',
    name: deal.customer_name || 'Creator',
    email: deal.customer_email || '',
    signed: !!deal.signed_at,
  }];
  if (agrIsVendor(deal)) {
    people.push({ role: 'matt', initials: 'MM', name: 'Matthew Morrow', email: 'matt@sbridgemedia.com', signed: agrRoleSigned(deal, 'matt') });
    people.push({ role: 'adam', initials: 'AV', name: 'Adam Vanderloop', email: 'adam@sbridgemedia.com', signed: agrRoleSigned(deal, 'adam') });
  }
  return people;
}
function agrFieldBoxStyle(field, snap) {
  const pw = Number(snap.pdf_width) || 612;
  const ph = Number(snap.pdf_height) || 792;
  const left = (Number(field.x) / pw) * 100;
  const top = ((ph - Number(field.y) - Number(field.h)) / ph) * 100;
  const width = (Number(field.w) / pw) * 100;
  const height = (Number(field.h) / ph) * 100;
  return `left:${left}%;top:${top}%;width:${width}%;height:${height}%`;
}
function agrDocFieldHtml(field, deal, snap, signRole, values, interactive) {
  const mine = field.role === signRole;
  const signed = agrRoleSigned(deal, field.role);
  const style = agrFieldBoxStyle(field, snap);
  if (field.role === 'sender' || field.field_type === 'text' || field.field_type === 'name' || field.field_type === 'date') {
    const value = field.field_type === 'date' && !signed && field.role !== 'sender' ? '' : agrFieldValue(field, deal, field.role, values);
    if (field.field_type === 'date') {
      const shown = value || 'Date signed (auto)';
      return `<span class="agr-doc-field agr-doc-date" data-role="${agrEsc(field.role)}" style="${style}">${agrEsc(shown)}</span>`;
    }
    if (value) return `<span class="agr-doc-field agr-doc-text${Number(field.cover_text) ? ' cover' : ''}" style="${style}">${agrEsc(value)}</span>`;
  }
  if ((field.field_type === 'signature' || field.field_type === 'initials') && signed) {
    const png = agrRolePng(deal, field.role, field.field_type);
    if (agrPngOk(png)) return `<span class="agr-doc-field agr-doc-ink" style="${style}"><img src="${png}" alt="${field.field_type === 'initials' ? 'Initials' : 'Signature'}"></span>`;
  }
  if (!interactive || !mine) {
    return `<span class="agr-doc-field agr-doc-wait" style="${style}" data-role="${agrEsc(field.role)}" title="Waiting for another signer" aria-label="Waiting for another signer"></span>`;
  }
  const label = field.field_type === 'signature' ? 'Sign here' : field.field_type === 'initials' ? 'Initial here' : (field.label || field.field_type);
  return `<button type="button" class="agr-tag agr-doc-tag" style="${style}" data-role="${agrEsc(field.role)}" data-field-id="${field.id}" data-field-type="${agrEsc(field.field_type)}" data-required="${Number(field.required) ? '1' : '0'}" data-page="${field.page}" aria-label="${agrEsc(label)}">${agrEsc(label)}</button>`;
}
function agrDocSignHtml(deal, role, token, snap, interactive) {
  const signRole = agrDocRoleForSign(role);
  const values = snap.values || {};
  const fields = snap.fields || [];
  const required = fields.filter((f) => f.role === signRole && Number(f.required) && (f.field_type === 'signature' || f.field_type === 'initials' || f.field_type === 'checkbox'));
  const pageCount = Number(snap.page_count || 1);
  const pages = [];
  const thumbs = [];
  for (let i = 1; i <= pageCount; i++) {
    const tags = fields.filter((f) => Number(f.page) === i).map((f) => agrDocFieldHtml(f, deal, snap, signRole, values, interactive)).join('');
    pages.push(`<section class="agr-page-block" id="agr-page-${i}" data-page="${i}"><div class="agr-pdf-page" data-page="${i}" role="group" aria-label="Page ${i} of ${pageCount}"><img src="/agreement/${token}/page/${i}" alt="Page ${i} of ${pageCount}" width="816" height="1056" loading="${i === 1 ? 'eager' : 'lazy'}" data-agr-page-img><canvas hidden aria-hidden="true"></canvas><div class="agr-page-fallback" hidden><p>This page could not be displayed.</p><button type="button" class="agr-btn sec" data-agr-page-retry>Try again</button></div><div class="agr-pdf-tags">${tags}</div></div></section>`);
    thumbs.push(`<button type="button" class="agr-thumb${i === 1 ? ' on' : ''}" data-page="${i}" aria-label="Page ${i}"><img src="/agreement/${token}/page/${i}" alt="" width="120" height="155" loading="lazy"><span>${i}</span></button>`);
  }
  const html = `<div class="agr-doc-pages" id="agr-doc-pages" data-agr-doc data-pdf="/agreement/${token}/document" data-pages="${pageCount}" data-pdf-width="${snap.pdf_width || 612}" data-pdf-height="${snap.pdf_height || 792}">
    <aside class="agr-side" id="agr-side" hidden>
      <div class="agr-side-head"><strong>Document preview</strong><button type="button" class="agr-side-close" id="agr-side-close" aria-label="Close document preview">«</button></div>
      <p>Document, ${pageCount} pages</p>
      <div class="agr-thumbs">${thumbs.join('')}</div>
    </aside>
    <div class="agr-page-stack">${pages.join('')}</div>
  </div>`;
  return { requiredCount: required.length, html };
}
function agrRecipientHeader(deal, token, title, fullySigned) {
  const people = agrRecipientList(deal);
  const avatars = people.map((person) => {
    const status = person.signed ? 'Signed' : 'Signer, waiting';
    return `<span class="agr-avatar" data-role="${agrEsc(person.role)}" tabindex="0"><span aria-hidden="true">${agrEsc(person.initials)}</span><span class="agr-avatar-card" role="tooltip"><strong>${agrEsc(person.name)}</strong><span>${agrEsc(status)}</span><span>${agrEsc(person.email)}</span></span></span>`;
  }).join('');
  const download = fullySigned
    ? `<a class="agr-final-dl on" href="/agreement/${token}/download">Download</a>`
    : '';
  return `<header class="agr-recip-head">
    <button type="button" class="agr-burger" id="agr-burger" aria-controls="agr-side" aria-expanded="false" aria-label="Open document preview">☰</button>
    <div class="agr-recip-title"><span class="agr-recip-logo">SouthBridge Media</span><strong>${agrEsc(title)}</strong><span>by ${agrEsc(deal.rep_email || 'SouthBridge Media')}</span></div>
    <div class="agr-avatars">${avatars}</div>
    <details class="agr-more"><summary>More actions</summary><div class="agr-more-menu">${fullySigned ? `<a href="/agreement/${token}/download">Download</a>` : '<span>Download</span>'}<button type="button" id="agr-print">Print</button></div></details>
  </header>
  <div class="agr-final-bar">${fullySigned ? '<p>The final PDF is ready.</p>' : '<p>Final PDF version will be available once all recipients have signed the document.</p>'}${download}</div>`;
}
async function agrServePageImage(env, snap, pageNo) {
  const n = Number(pageNo);
  if (!snap || !(n >= 1 && n <= Number(snap.page_count || 0))) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  let file = await agrLoadFile(env, agrPageImageKey(snap.template_id, n));
  if (!file) {
    const pdf = await agrLoadFile(env, snap.pdf_key);
    if (pdf && pdf.body) {
      await agrPrerenderTemplate(env, snap.template_id, pdf.body instanceof Uint8Array ? pdf.body : new Uint8Array(pdf.body));
      file = await agrLoadFile(env, agrPageImageKey(snap.template_id, n));
    }
  }
  if (!file) return new Response('Page image is not ready', { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(file.body, { headers: { 'content-type': file.contentType || 'image/jpeg', 'cache-control': 'private, max-age=300', 'x-content-type-options': 'nosniff' } });
}

async function agrDocsAdmin(req, env, url, p, who) {
  if (!p.startsWith('/admin/agreements/documents')) return null;
  if (!agrIsOwner(who, env)) return new Response('Not allowed', { status: 403, headers: adminHeaders() });
  const msg = url.searchParams.get('msg') || '';
  if (p === '/admin/agreements/documents' && req.method === 'GET') {
    const rows = (await env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE active = 1 ORDER BY kind, id DESC').all()).results || [];
    const list = rows.length ? `<table class="agr-table"><thead><tr><th>Name</th><th>Kind</th><th>Pages</th><th>Version</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td>${agrEsc(r.name)}</td><td>${agrEsc(r.kind)}</td><td>${r.page_count}</td><td>${r.version}</td><td><a href="/admin/agreements/documents/${r.id}">Place fields</a></td></tr>`).join('')}</tbody></table>` : '<p class="empty">No document templates yet.</p>';
    const body = `<h1>Document templates</h1><p class="agr-lead">Upload the original PDF, then place signature, initials, and text fields on the pages. A website plan with no uploaded PDF uses a generated base document.</p>
      <section class="agr-block"><h2>Upload a template</h2><div class="agr-block-body"><form class="agr-form" method="post" action="/admin/agreements/documents" enctype="multipart/form-data">
        <label><span>Name <span class="agr-req" aria-hidden="true">*</span></span><input name="name" required maxlength="120"></label>
        <label><span>Agreement kind <span class="agr-req" aria-hidden="true">*</span></span><select name="kind" required><option value="vendor">Vendor Creator Agreement</option><option value="base">Base Plan</option><option value="full">Full Business Suite</option><option value="premier">Premier Suite</option></select></label>
        <label class="wide"><span>PDF <span class="agr-req" aria-hidden="true">*</span></span><input name="pdf" type="file" accept="application/pdf" required></label>
        <div class="wide"><button class="agr-btn" type="submit">Upload template</button></div>
      </form></div></section><section class="agr-block"><h2>Saved templates</h2><div class="agr-block-body">${list}</div></section>`;
    return agrAdminShell('Document templates', 'deals', body, msg);
  }
  if (p === '/admin/agreements/documents' && req.method === 'POST') {
    const b = await readBody(req);
    const name = String(b.name || '').trim().slice(0, 120);
    const kind = agrDocKind(String(b.kind || ''));
    const file = b.pdf;
    if (!name || !kind || !file || typeof file.arrayBuffer !== 'function') return new Response(null, { status: 303, headers: { location: '/admin/agreements/documents?msg=' + encodeURIComponent('Name, kind, and a PDF are required.') } });
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length < 8 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF') return new Response(null, { status: 303, headers: { location: '/admin/agreements/documents?msg=' + encodeURIComponent('Upload a PDF file.') } });
    let pages = 0;
    try { pages = await agrPdfPageCount(bytes); } catch (_) { return new Response(null, { status: 303, headers: { location: '/admin/agreements/documents?msg=' + encodeURIComponent('That PDF could not be read.') } }); }
    const key = 'templates/' + kind + '-' + agrToken().slice(0, 12) + '.pdf';
    await agrStoreFile(env, key, bytes, 'application/pdf');
    const prev = await agrActiveDocTemplate(env, kind);
    const version = prev ? Number(prev.version || 1) + 1 : 1;
    if (prev) await env.DB.prepare('UPDATE agreement_doc_templates SET active = 0, updated_at = ? WHERE id = ?').bind(agrNow(), prev.id).run();
    const now = agrNow();
    const ins = await env.DB.prepare(`INSERT INTO agreement_doc_templates (name, kind, pdf_key, page_count, version, active, source, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 'upload', ?, ?, ?)`)
      .bind(name, kind, key, pages, version, who.email, now, now).run();
    await agrPrerenderTemplate(env, ins.meta.last_row_id, bytes);
    await agrAutoPlaceFields(env, ins.meta.last_row_id, bytes, kind);
    return new Response(null, { status: 303, headers: { location: '/admin/agreements/documents/' + ins.meta.last_row_id + '?msg=' + encodeURIComponent('Fields were placed from the document. Review them, then choose Looks good.') } });
  }
  const one = p.match(/^\/admin\/agreements\/documents\/(\d+)$/);
  if (one && req.method === 'GET') {
    const tpl = await env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE id = ?').bind(Number(one[1])).first();
    if (!tpl) return new Response('Not found', { status: 404, headers: adminHeaders() });
    const fields = await agrTemplateFields(env, tpl.id);
    const body = `<h1>Place fields</h1><p class="agr-lead">${agrEsc(tpl.name)}, ${agrEsc(tpl.kind)}, version ${tpl.version}. Fields were placed from the document text. Review the preview, adjust only if needed, then choose Looks good.</p>
      <ul class="agr-legend" aria-label="Signer colors"><li><span class="agr-swatch" aria-hidden="true"></span>Creator</li><li><span class="agr-swatch matt" aria-hidden="true"></span>Matthew Morrow</li><li><span class="agr-swatch adam" aria-hidden="true"></span>Adam Vanderloop</li><li><span class="agr-swatch wait" aria-hidden="true"></span>Sender</li></ul>
      <div id="agr-field-editor" data-template-id="${tpl.id}" data-pages="${tpl.page_count}" data-pdf="/admin/agreements/documents/${tpl.id}/pdf">
        <div class="agr-field-tools">
          <div class="agr-palette" role="toolbar" aria-label="Field palette">
            <button type="button" class="agr-btn sec" data-agr-palette="signature">Signature</button>
            <button type="button" class="agr-btn sec" data-agr-palette="initials">Initials</button>
            <button type="button" class="agr-btn sec" data-agr-palette="text">Text field</button>
            <button type="button" class="agr-btn sec" data-agr-palette="date">Date</button>
            <button type="button" class="agr-btn sec" id="agr-palette-more" aria-expanded="false">Show all</button>
            <span id="agr-palette-extra" hidden>
              <button type="button" class="agr-btn sec" data-agr-palette="checkbox">Checkbox</button>
              <button type="button" class="agr-btn sec" data-agr-palette="dropdown">Dropdown</button>
              <button type="button" class="agr-btn sec" data-agr-palette="radio">Radio buttons</button>
              <button type="button" class="agr-btn sec" data-agr-palette="file">File upload</button>
            </span>
          </div>
          <label>Assign to <select id="agr-field-role"><option value="customer">Customer/Creator</option><option value="matt">SouthBridge Member 1</option><option value="adam">SouthBridge Member 2</option><option value="sender">Sender-filled</option></select></label>
          <label>Type <select id="agr-field-type"><option value="signature">Signature</option><option value="initials">Initials</option><option value="date">Date signed</option><option value="name">Full name</option><option value="text">Text</option><option value="checkbox">Checkbox</option></select></label>
          <label>Merge <select id="agr-field-merge"><option value="">None</option>${AGR_MERGE_VARS.map((v) => `<option value="${v}">${v}</option>`).join('')}</select></label>
          <label><input type="checkbox" id="agr-field-required" checked> Required</label>
          <label><input type="checkbox" id="agr-field-cover"> Cover underlying text</label>
          <label><input type="checkbox" id="agr-require-approval"${Number(tpl.require_approval) ? ' checked' : ''}> Require approval</label>
          <button class="agr-btn sec" type="button" id="agr-field-add">Add field</button>
          <button class="agr-btn sec" type="button" id="agr-field-initials">Add initials to every page</button>
          <button class="agr-btn" type="button" id="agr-field-save">Looks good</button>
        </div>
        <aside id="agr-field-props" class="agr-field-props" hidden>
          <h2>Field properties</h2>
          <label>Assign to <select id="agr-prop-role"><option value="customer">Customer/Creator</option><option value="matt">SouthBridge Member 1</option><option value="adam">SouthBridge Member 2</option><option value="sender">Sender-filled</option></select></label>
          <label>Field type <select id="agr-prop-access"><option value="required">Required</option><option value="optional">Optional</option><option value="readonly">Read-only</option></select></label>
          <label>Placeholder <input id="agr-prop-placeholder" maxlength="80"></label>
          <label>Date format <input id="agr-prop-date" value="MM / DD / YYYY"></label>
          <label><input type="checkbox" id="agr-prop-autofill" checked> Autofill with date signed</label>
          <label>Field ID <input id="agr-prop-id" maxlength="40"></label>
          <button type="button" class="agr-btn sec" id="agr-prop-copy">Copy</button>
          <button type="button" class="agr-btn sec" id="agr-prop-dup">Duplicate</button>
          <button type="button" class="agr-btn sec" id="agr-prop-del">Delete</button>
        </aside>
        <p id="agr-field-status" aria-live="polite"></p>
        <div id="agr-field-pages"></div>
        <script type="application/json" id="agr-field-data">${JSON.stringify(fields).replace(/</g, '\\u003c')}</script>
      </div>`;
    return agrAdminShell('Place fields', 'deals', body, msg);
  }
  const pdf = p.match(/^\/admin\/agreements\/documents\/(\d+)\/pdf$/);
  if (pdf && req.method === 'GET') {
    const tpl = await env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE id = ?').bind(Number(pdf[1])).first();
    if (!tpl) return new Response('Not found', { status: 404, headers: adminHeaders() });
    const file = await agrLoadFile(env, tpl.pdf_key);
    if (!file) return new Response('Not found', { status: 404, headers: adminHeaders() });
    return new Response(file.body, { headers: { 'content-type': 'application/pdf', 'cache-control': 'no-store' } });
  }
  const pageImg = p.match(/^\/admin\/agreements\/documents\/(\d+)\/page\/(\d+)$/);
  if (pageImg && req.method === 'GET') {
    const tpl = await env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE id = ?').bind(Number(pageImg[1])).first();
    if (!tpl) return new Response('Not found', { status: 404, headers: adminHeaders() });
    return agrServePageImage(env, { template_id: tpl.id, page_count: tpl.page_count, pdf_key: tpl.pdf_key }, pageImg[2]);
  }
  const pageSave = p.match(/^\/admin\/agreements\/documents\/(\d+)\/pages$/);
  if (pageSave && req.method === 'POST') {
    const tpl = await env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE id = ?').bind(Number(pageSave[1])).first();
    if (!tpl) return new Response('Not found', { status: 404, headers: adminHeaders() });
    const b = await req.json().catch(() => ({}));
    const pages = Array.isArray(b.pages) ? b.pages : [];
    for (const page of pages.slice(0, 40)) {
      const n = Number(page.page);
      const data = String(page.jpeg || '');
      if (!(n >= 1 && n <= tpl.page_count) || !data.startsWith('data:image/jpeg;base64,')) continue;
      await agrStoreFile(env, agrPageImageKey(tpl.id, n), agrUnb64Bytes(data.slice('data:image/jpeg;base64,'.length)), 'image/jpeg');
    }
    return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  const detect = p.match(/^\/admin\/agreements\/documents\/(\d+)\/detect$/);
  if (detect && req.method === 'POST') {
    const tpl = await env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE id = ?').bind(Number(detect[1])).first();
    if (!tpl) return new Response('Not found', { status: 404, headers: adminHeaders() });
    const b = await req.json().catch(() => ({}));
    const lines = Array.isArray(b.lines) ? b.lines : [];
    const fields = agrDetectFieldsFromLines(lines, tpl.kind);
    const existing = await agrTemplateFields(env, tpl.id);
    if (!existing.length && fields.length) await agrSaveFields(env, tpl.id, fields);
    const saved = existing.length ? existing : await agrTemplateFields(env, tpl.id);
    return new Response(JSON.stringify({ ok: true, fields: saved.length ? saved : fields }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  const save = p.match(/^\/admin\/agreements\/documents\/(\d+)\/fields$/);
  if (save && req.method === 'POST') {
    const tpl = await env.DB.prepare('SELECT * FROM agreement_doc_templates WHERE id = ?').bind(Number(save[1])).first();
    if (!tpl) return new Response('Not found', { status: 404, headers: adminHeaders() });
    const b = await req.json().catch(() => ({}));
    const fields = Array.isArray(b.fields) ? b.fields : [];
    const clean = [];
    for (const f of fields.slice(0, 200)) {
      const field_type = AGR_DOC_TYPES.includes(f.field_type) ? f.field_type : '';
      const role = AGR_DOC_ROLES.includes(f.role) ? f.role : '';
      const page = Number(f.page);
      if (!field_type || !role || !(page >= 1 && page <= tpl.page_count)) continue;
      clean.push({
        page, field_type, role, required: f.access === 'optional' || f.access === 'readonly' ? 0 : (f.required ? 1 : 0),
        merge_var: AGR_MERGE_VARS.includes(f.merge_var) ? f.merge_var : '',
        cover_text: f.cover_text ? 1 : 0,
        x: Number(f.x) || 0, y: Number(f.y) || 0, w: Math.max(12, Number(f.w) || 40), h: Math.max(10, Number(f.h) || 16),
        label: String(f.label || '').slice(0, 80),
        access: f.access === 'optional' || f.access === 'readonly' ? f.access : 'required',
        placeholder: String(f.placeholder || '').slice(0, 80),
        date_format: String(f.date_format || 'MM / DD / YYYY').slice(0, 32),
        autofill_signed: f.autofill_signed === false ? 0 : 1,
        field_key: String(f.field_key || '').slice(0, 40),
      });
    }
    await agrSaveFields(env, tpl.id, clean);
    if (typeof b.require_approval === 'boolean') await env.DB.prepare('UPDATE agreement_doc_templates SET require_approval = ? WHERE id = ?').bind(b.require_approval ? 1 : 0, tpl.id).run();
    await env.DB.prepare('UPDATE agreement_doc_templates SET version = version + 1, updated_at = ? WHERE id = ?').bind(agrNow(), tpl.id).run();
    return new Response(JSON.stringify({ ok: true, count: clean.length }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  return new Response('Not found', { status: 404, headers: adminHeaders() });
}
