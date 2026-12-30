// Shared field detection. Upload extraction and the browser editor both pass
// text items into agrDetectFieldsFromLines, so signature and date roles match.
// pdfjsLib is imported by the Worker build.

async function agrPdfTextLines(bytes) {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const raw = src.slice();
  const pdf = await pdfjsLib.getDocument({
    data: raw,
    disableWorker: true,
    isEvalSupported: false,
    useSystemFonts: true,
    verbosity: 0,
  }).promise;
  const lines = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    for (const item of content.items || []) {
      const text = String(item.str || '');
      if (!text.trim()) continue;
      lines.push({
        page: i,
        text,
        x: Number(item.transform && item.transform[4]) || 0,
        y: Number(item.transform && item.transform[5]) || 0,
        w: Number(item.width) || 40,
        h: Number(item.height) || 12,
        pageWidth: viewport.width,
        pageHeight: viewport.height,
      });
    }
  }
  return lines;
}

function agrNamedRole(text) {
  const value = String(text || '');
  if (/Matthew Morrow|Matt Morrow/i.test(value)) return 'matt';
  if (/Adam Vanderloop/i.test(value)) return 'adam';
  if (/\b(Creator|Vendor|Customer|Client)\b/i.test(value)) return 'customer';
  return '';
}

function agrCollectRuns(items) {
  const runs = [];
  for (const item of items) {
    const re = /_{3,}/g;
    let match;
    const len = Math.max(1, String(item.text || '').length);
    while ((match = re.exec(item.text))) {
      runs.push({
        page: item.page,
        text: match[0],
        x: item.x + (match.index / len) * (item.w || 40),
        y: item.y,
        w: Math.max(24, (match[0].length / len) * (item.w || 40)),
        h: item.h || 12,
        item,
        start: match.index,
      });
    }
  }
  return runs;
}

function agrLabelHits(items, re) {
  const hits = [];
  for (const item of items) {
    const text = String(item.text || '');
    const match = text.match(re);
    if (!match) continue;
    const len = Math.max(1, text.length);
    const index = match.index || 0;
    hits.push({
      item,
      page: item.page,
      text,
      index,
      x: item.x + (index / len) * (item.w || 40),
      y: item.y,
      endX: item.x + ((index + match[0].length) / len) * (item.w || 40),
      w: item.w || 40,
      h: item.h || 12,
    });
  }
  return hits;
}

function agrNearestLabelLeft(run, items) {
  const left = items.filter((item) => item.page === run.page && Math.abs(item.y - run.y) <= 3 && item.x < run.x - 1 && /(?:By|Signature|Date|initials)\s*:/i.test(item.text));
  left.sort((a, b) => b.x - a.x);
  return left[0] || null;
}

function agrRunAfterLabel(label, runs, used, items, kind) {
  const ownedByOther = (run) => {
    if (!items || !kind) return false;
    const nearest = agrNearestLabelLeft(run, items);
    if (!nearest) return false;
    if (kind === 'signature') return /Date\s*:/i.test(nearest.text) || /initials\s*:/i.test(nearest.text);
    if (kind === 'date') return /(?:By|Signature)\s*:/i.test(nearest.text) || /initials\s*:/i.test(nearest.text);
    return false;
  };
  const sameItem = runs.filter((run) => !used.has(run) && run.item === label.item && run.start >= label.index && !ownedByOther(run));
  sameItem.sort((a, b) => a.start - b.start);
  if (sameItem[0] && kind !== 'signature') return sameItem[0];
  if (sameItem[0] && kind === 'signature') {
    const dateAt = String(label.item.text || '').search(/Date\s*:/i);
    if (dateAt < 0 || sameItem[0].start < dateAt) return sameItem[0];
  }
  const sameLine = runs.filter((run) => !used.has(run) && run.page === label.page && Math.abs(run.y - label.y) <= 3 && run.x >= label.endX - 2 && !ownedByOther(run));
  sameLine.sort((a, b) => a.x - b.x);
  if (sameLine[0]) return sameLine[0];
  const below = runs.filter((run) => !used.has(run) && run.page === label.page && label.y - run.y > 3 && label.y - run.y <= 18 && run.x >= label.x - 8 && run.x <= label.endX + 120 && !ownedByOther(run));
  below.sort((a, b) => (label.y - a.y) - (label.y - b.y) || a.x - b.x);
  return below[0] || null;
}

function agrBlockRole(anchor, items) {
  const pageItems = items.filter((item) => item.page === anchor.page);
  const below = pageItems
    .filter((item) => anchor.y - item.y > 1 && anchor.y - item.y <= 52)
    .sort((a, b) => b.y - a.y || a.x - b.x);
  for (const item of below) {
    const role = agrNamedRole(item.text);
    if (role === 'matt' || role === 'adam') return role;
  }
  const nearby = pageItems
    .filter((item) => {
      const dy = item.y - anchor.y;
      const beside = Math.abs(dy) <= 8 && anchor.x >= item.x - 4;
      const above = dy >= -2 && dy <= 48;
      return beside || above;
    })
    .sort((a, b) => Math.abs(a.y - anchor.y) - Math.abs(b.y - anchor.y) || a.x - b.x);
  for (const item of nearby) {
    const role = agrNamedRole(item.text);
    if (role) return role;
  }
  for (const item of below) {
    const role = agrNamedRole(item.text);
    if (role) return role;
  }
  return 'customer';
}

function agrDateRole(dateItem, signatures, items) {
  let best = null;
  let dist = Infinity;
  for (const field of signatures) {
    if (field.page !== dateItem.page) continue;
    const d = Math.abs((field.y + field.h / 2) - dateItem.y);
    if (d < dist) {
      dist = d;
      best = field;
    }
  }
  if (best && dist <= 36) return best.role;
  return agrBlockRole(dateItem, items);
}

function agrDetectFieldsFromLines(lines, kind) {
  const items = (lines || []).map((line) => ({
    page: Number(line.page) || 1,
    text: String(line.text || ''),
    x: Number(line.x) || 0,
    y: Number(line.y) || 0,
    w: Number(line.w) || 40,
    h: Number(line.h) || 12,
    pageWidth: Number(line.pageWidth) || 612,
    pageHeight: Number(line.pageHeight) || 792,
  })).filter((item) => item.text.trim()).sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);

  const fields = [];
  const add = (field) => fields.push(Object.assign({ required: 1, merge_var: '', cover_text: 0, label: '', access: 'required' }, field));
  const runs = agrCollectRuns(items);
  const used = new Set();
  const pages = {};
  for (const item of items) {
    if (!pages[item.page]) pages[item.page] = { initials: false, width: item.pageWidth || 612 };
  }

  for (const label of agrLabelHits(items, /initials\s*:/i)) {
    const first = agrRunAfterLabel(label, runs, used, items, 'initials');
    if (!first) continue;
    pages[label.page].initials = true;
    const south = /SouthBridge initials/i.test(label.text);
    if (south) {
      used.add(first);
      add({ page: label.page, field_type: 'initials', role: 'matt', label: 'Matt initials', x: first.x, y: first.y - 2, w: Math.max(36, first.w), h: 18 });
      const second = agrRunAfterLabel({ page: label.page, item: first.item, index: first.start + first.text.length, x: first.x, y: first.y, endX: first.x + first.w }, runs, used, items, 'initials');
      if (second) {
        used.add(second);
        add({ page: label.page, field_type: 'initials', role: 'adam', label: 'Adam initials', x: second.x, y: second.y - 2, w: Math.max(36, second.w), h: 18 });
      }
    } else {
      used.add(first);
      const role = /Creator initials/i.test(label.text) ? 'customer' : (agrNamedRole(label.text) || 'customer');
      add({ page: label.page, field_type: 'initials', role, label: 'Initials', x: first.x, y: first.y - 2, w: Math.max(36, first.w), h: 18 });
    }
  }

  const signatures = [];
  for (const label of agrLabelHits(items, /(?:^|[^A-Za-z])(By|Signature)\s*:/i)) {
    if (/initials/i.test(label.text)) continue;
    const run = agrRunAfterLabel(label, runs, used, items, 'signature');
    if (!run) continue;
    used.add(run);
    const role = agrBlockRole(label.item, items);
    const field = { page: label.page, field_type: 'signature', role, label: 'Signature', x: run.x, y: run.y - 4, w: Math.max(80, run.w), h: 22 };
    add(field);
    signatures.push(field);
  }

  for (const run of runs) {
    if (used.has(run)) continue;
    const claimedByOtherLabel = items.some((item) => item.page === run.page && Math.abs(item.y - run.y) <= 3 && item.x < run.x && /(Date\s*:|initials\s*:)/i.test(item.text));
    if (claimedByOtherLabel) continue;
    const headingNear = items.some((item) => {
      if (item.page !== run.page) return false;
      if (!agrNamedRole(item.text) && !/SouthBridge Media|Co-Founder/i.test(item.text)) return false;
      const beside = Math.abs(item.y - run.y) <= 8 && run.x >= item.x - 4;
      const under = item.y > run.y && item.y - run.y <= 36;
      return beside || under;
    });
    if (!headingNear) continue;
    used.add(run);
    const role = agrBlockRole(run, items);
    const field = { page: run.page, field_type: 'signature', role, label: 'Signature', x: run.x, y: run.y - 4, w: Math.max(80, run.w), h: 22 };
    add(field);
    signatures.push(field);
  }

  for (const label of agrLabelHits(items, /Date\s*:/i)) {
    const run = agrRunAfterLabel(label, runs, used, items, 'date');
    if (!run) continue;
    used.add(run);
    const role = agrDateRole(label, signatures, items);
    add({ page: label.page, field_type: 'date', role, label: 'Date signed', required: 0, x: run.x, y: run.y - 2, w: Math.max(48, run.w), h: 14 });
  }

  const grouped = [];
  for (const item of items) {
    const line = grouped.find((row) => row.page === item.page && Math.abs(row.y - item.y) <= 3);
    if (!line) grouped.push({ page: item.page, text: item.text, x: item.x, y: item.y, w: item.w, h: item.h });
    else {
      line.text += (item.x > line.x + line.w - 2 ? ' ' : '') + item.text;
      line.w = Math.max(line.w, item.x + item.w - line.x);
    }
  }
  for (const line of grouped) {
    const text = line.text;
    const nameLine = text.match(/Name:\s*(.+)$/i);
    if (nameLine && !/_{3,}/.test(nameLine[1])) {
      const role = agrNamedRole(nameLine[1]) || 'customer';
      add({ page: line.page, field_type: 'name', role, label: 'Full name', required: 0, cover_text: role === 'customer' ? 1 : 0, x: line.x, y: line.y - 2, w: Math.max(80, line.w), h: 14 });
      if (role === 'customer') add({ page: line.page, field_type: 'text', role: 'sender', merge_var: 'customer_name', cover_text: 1, required: 0, label: 'Customer name', x: line.x, y: line.y - 2, w: Math.max(80, line.w), h: 14 });
    }
    const creator = text.match(/and\s+(.+?)\s+\("Creator"\)/i);
    if (creator) add({ page: line.page, field_type: 'text', role: 'sender', merge_var: 'customer_name', cover_text: 1, required: 0, label: 'Customer name', x: line.x, y: line.y - 2, w: Math.max(60, line.w), h: 14 });
    const brand = text.match(/under the brand\s+(.+?)\s+\((@[^)]+)\)/i) || text.match(/Company \/ Social Media Brand:\s*(.+?)\s+\((@[^)]+)\)/i);
    if (brand) {
      add({ page: line.page, field_type: 'text', role: 'sender', merge_var: 'business_name', cover_text: 1, required: 0, label: 'Brand', x: line.x, y: line.y - 2, w: Math.max(60, line.w / 2), h: 14 });
      add({ page: line.page, field_type: 'text', role: 'sender', merge_var: 'social_handle', cover_text: 1, required: 0, label: 'Handle', x: line.x + line.w / 2, y: line.y - 2, w: Math.max(40, line.w / 2), h: 14 });
    }
    const email = text.match(/Email:\s*(\S+@\S+)/i);
    if (email) add({ page: line.page, field_type: 'text', role: 'sender', merge_var: 'email', cover_text: 1, required: 0, label: 'Email', x: line.x, y: line.y - 2, w: Math.max(80, line.w), h: 14 });
  }

  const pageCount = Math.max(1, ...Object.keys(pages).map(Number), ...items.map((item) => item.page));
  for (let page = 1; page <= pageCount; page++) {
    const info = pages[page] || { initials: false, width: 612 };
    if (!info.initials) add({ page, field_type: 'initials', role: 'customer', label: 'Initials', x: (info.width || 612) - 112, y: 28, w: 54, h: 22 });
    if (kind === 'vendor') {
      if (!fields.some((f) => f.page === page && f.role === 'matt' && f.field_type === 'initials')) add({ page, field_type: 'initials', role: 'matt', label: 'Matt initials', x: 400, y: 28, w: 40, h: 22 });
      if (!fields.some((f) => f.page === page && f.role === 'adam' && f.field_type === 'initials')) add({ page, field_type: 'initials', role: 'adam', label: 'Adam initials', x: 448, y: 28, w: 40, h: 22 });
    }
  }
  return fields;
}
