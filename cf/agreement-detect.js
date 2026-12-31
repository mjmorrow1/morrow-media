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
      add({ page: label.page, field_type: 'initials', role: 'matt', label: 'Matt initials', x: first.x, y: first.y - 2, w: Math.max(48, first.w), h: 24 });
      const second = agrRunAfterLabel({ page: label.page, item: first.item, index: first.start + first.text.length, x: first.x, y: first.y, endX: first.x + first.w }, runs, used, items, 'initials');
      if (second) {
        used.add(second);
        add({ page: label.page, field_type: 'initials', role: 'adam', label: 'Adam initials', x: second.x, y: second.y - 2, w: Math.max(48, second.w), h: 24 });
      }
    } else {
      used.add(first);
      const role = /Creator initials/i.test(label.text) ? 'customer' : (agrNamedRole(label.text) || 'customer');
      add({ page: label.page, field_type: 'initials', role, label: 'Initials', x: first.x, y: first.y - 2, w: Math.max(52, first.w), h: 24 });
    }
  }

  const signatures = [];
  for (const label of agrLabelHits(items, /(?:^|[^A-Za-z])(By|Signature)\s*:/i)) {
    if (/initials/i.test(label.text)) continue;
    const run = agrRunAfterLabel(label, runs, used, items, 'signature');
    if (!run) continue;
    used.add(run);
    const role = agrBlockRole(label.item, items);
    const field = { page: label.page, field_type: 'signature', role, label: 'Signature', x: run.x, y: run.y - 2, w: agrSignFieldWidth(run, items), h: agrSignFieldHeight(run, items) };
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
    const field = { page: run.page, field_type: 'signature', role, label: 'Signature', x: run.x, y: run.y - 2, w: agrSignFieldWidth(run, items), h: agrSignFieldHeight(run, items) };
    add(field);
    signatures.push(field);
  }

  for (const label of agrLabelHits(items, /Date\s*:/i)) {
    const run = agrRunAfterLabel(label, runs, used, items, 'date');
    if (!run) continue;
    used.add(run);
    const role = agrDateRole(label, signatures, items);
    add({ page: label.page, field_type: 'date', role, label: 'Date signed', required: 0, x: run.x, y: run.y - 2, w: Math.max(128, run.w), h: 18 });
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
    if (nameLine && /_{3,}/.test(nameLine[1])) {
      const role = agrNamedRole(nameLine[1]) || 'customer';
      add({ page: line.page, field_type: 'name', role, label: 'Full name', required: 0, cover_text: 0, x: line.x, y: line.y - 2, w: Math.max(80, line.w), h: 14 });
    }
  }
  for (const item of items) {
    const text = item.text;
    const brand = text.match(/under the brand\s+(.+?)\s+\((@[^)]+)\)/i) || text.match(/Company \/ Social Media Brand:\s*(.+?)\s+\((@[^)]+)\)/i);
    if (brand) {
      const brandAt = text.indexOf(brand[1]);
      const handleAt = text.indexOf(brand[2]);
      const brandBox = agrSliceBox(item, brandAt, brandAt + brand[1].length);
      const handleBox = agrSliceBox(item, handleAt, handleAt + brand[2].length);
      add({ page: item.page, field_type: 'text', role: 'sender', merge_var: 'business_name', cover_text: 1, required: 0, label: 'Brand', x: brandBox.x, y: brandBox.y - 1, w: brandBox.w, h: brandBox.h + 2 });
      add({ page: item.page, field_type: 'text', role: 'sender', merge_var: 'social_handle', cover_text: 1, required: 0, label: 'Handle', x: handleBox.x, y: handleBox.y - 1, w: handleBox.w, h: handleBox.h + 2 });
    }
    const email = text.match(/Email:\s*(\S+@\S+)/i);
    if (email) {
      const emailAt = text.indexOf(email[1]);
      const emailBox = agrSliceBox(item, emailAt, emailAt + email[1].length);
      add({ page: item.page, field_type: 'text', role: 'sender', merge_var: 'email', cover_text: 1, required: 0, label: 'Email', x: emailBox.x, y: emailBox.y - 1, w: emailBox.w, h: emailBox.h + 2 });
    }
  }

  const pageCount = Math.max(1, ...Object.keys(pages).map(Number), ...items.map((item) => item.page));
  for (let page = 1; page <= pageCount; page++) {
    const info = pages[page] || { initials: false, width: 612 };
    if (!info.initials) add({ page, field_type: 'initials', role: 'customer', label: 'Initials', x: (info.width || 612) - 112, y: 28, w: 54, h: 24 });
    if (kind === 'vendor') {
      if (!fields.some((f) => f.page === page && f.role === 'matt' && f.field_type === 'initials')) add({ page, field_type: 'initials', role: 'matt', label: 'Matt initials', x: 400, y: 28, w: 44, h: 24 });
      if (!fields.some((f) => f.page === page && f.role === 'adam' && f.field_type === 'initials')) add({ page, field_type: 'initials', role: 'adam', label: 'Adam initials', x: 448, y: 28, w: 44, h: 24 });
    }
  }
  return agrDedupeFields(fields);
}

const AGR_HELV = {
  ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278,
  0: 556, 1: 556, 2: 556, 3: 556, 4: 556, 5: 556, 6: 556, 7: 556, 8: 556, 9: 556, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  '[': 278, '\\': 278, ']': 278, '^': 469, _: 556, '`': 333,
  a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500,
  '{': 334, '|': 260, '}': 334, '~': 584,
};

function agrHelveticaWidth(text, size) {
  let units = 0;
  const value = String(text || '');
  for (let i = 0; i < value.length; i++) units += AGR_HELV[value[i]] || 556;
  return units * (Number(size) || 11) / 1000;
}

function agrSliceBox(item, start, end) {
  const text = String(item.text || '');
  const size = Number(item.h) || 11;
  const full = agrHelveticaWidth(text, size) || Number(item.w) || 40;
  const scale = (Number(item.w) || full) / full;
  const from = Math.max(0, start);
  const to = Math.max(from, end);
  return {
    x: Number(item.x) + agrHelveticaWidth(text.slice(0, from), size) * scale,
    y: Number(item.y) || 0,
    w: Math.max(8, agrHelveticaWidth(text.slice(from, to), size) * scale),
    h: size,
  };
}

function agrTextX(line, index) {
  const box = agrSliceBox(line, 0, Math.max(0, index));
  return box.x + box.w;
}

function agrSignFieldWidth(run, items) {
  let right = run.x + Math.max(168, run.w);
  for (const item of items) {
    if (item.page !== run.page || Math.abs(item.y - run.y) > 10) continue;
    if (item.x > run.x + 8 && /Date\s*:/i.test(item.text)) right = Math.min(right, item.x - 8);
  }
  return Math.max(run.w, right - run.x);
}

function agrSignFieldHeight(run, items) {
  let gap = 36;
  for (const item of items) {
    if (item.page !== run.page || item.y <= run.y + 2) continue;
    if (item.x > run.x + Math.max(run.w, 160) + 8 || item.x + item.w < run.x - 8) continue;
    gap = Math.min(gap, item.y - run.y - 2);
  }
  return Math.max(16, Math.min(36, gap));
}

function agrFieldsOverlap(a, b) {
  if (Number(a.page) !== Number(b.page)) return false;
  const ax2 = Number(a.x) + Number(a.w);
  const ay2 = Number(a.y) + Number(a.h);
  const bx2 = Number(b.x) + Number(b.w);
  const by2 = Number(b.y) + Number(b.h);
  const w = Math.min(ax2, bx2) - Math.max(Number(a.x), Number(b.x));
  const h = Math.min(ay2, by2) - Math.max(Number(a.y), Number(b.y));
  if (w <= 0 || h <= 0) return false;
  const area = w * h;
  const smaller = Math.min(Number(a.w) * Number(a.h), Number(b.w) * Number(b.h)) || 1;
  return area / smaller > 0.35;
}

function agrDedupeFields(fields) {
  const kept = [];
  for (const field of fields) {
    const clash = kept.find((other) => agrFieldsOverlap(field, other));
    if (!clash) { kept.push(field); continue; }
    const rank = (f) => (f.field_type === 'signature' || f.field_type === 'initials' || f.field_type === 'date' ? 2 : 1);
    if (rank(field) > rank(clash)) kept[kept.indexOf(clash)] = field;
  }
  return kept;
}
