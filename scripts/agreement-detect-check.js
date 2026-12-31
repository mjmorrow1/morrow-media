#!/usr/bin/env node
// Unit check for agreement field detection. Uses a synthetic PDF only.
const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts } = require('pdf-lib');

const ROOT = path.join(__dirname, '..');

function assert(cond, msg) { if (!cond) throw new Error(msg); }

function loadDetector() {
  const src = fs.readFileSync(path.join(ROOT, 'cf/agreement-detect.js'), 'utf8');
  return new Function(src + '\nreturn { agrDetectFieldsFromLines, agrSliceBox };')();
}

async function syntheticVendorPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const draw = (page, text, x, y) => page.drawText(text, { x, y, size: 11, font });
  for (let n = 1; n <= 3; n++) {
    const page = doc.addPage([612, 792]);
    draw(page, 'Vendor Creator Agreement page ' + n, 48, 740);
    if (n === 1) {
      draw(page, 'and Riley Chen ("Creator"), who publishes content under the brand Chen Studio (@chenstudio).', 48, 700);
    }
    draw(page, 'Creator initials:', 48, 48);
    draw(page, '__________', 150, 48);
    draw(page, 'SouthBridge initials:', 250, 48);
    draw(page, 'Matt', 380, 48);
    draw(page, '__________', 410, 48);
    draw(page, 'Adam', 490, 48);
    draw(page, '__________', 524, 48);
    if (n !== 3) continue;
    draw(page, 'SOUTHBRIDGE MEDIA, LLC', 48, 420);
    draw(page, 'By:', 48, 400);
    draw(page, '__________', 78, 400);
    draw(page, 'Date:', 200, 400);
    draw(page, '__________', 240, 400);
    draw(page, 'Name: Matthew Morrow', 48, 382);
    draw(page, 'Co-Founder', 48, 366);

    draw(page, 'SOUTHBRIDGE MEDIA, LLC', 48, 320);
    draw(page, 'By:', 48, 300);
    draw(page, '__________', 78, 284);
    draw(page, 'Date:', 200, 300);
    draw(page, '__________', 240, 300);
    draw(page, 'Name: Adam Vanderloop', 48, 266);
    draw(page, 'Co-Founder', 48, 250);

    draw(page, 'CREATOR / VENDOR', 48, 210);
    draw(page, 'Signature:', 48, 190);
    draw(page, '__________', 118, 190);
    draw(page, 'Date:', 230, 190);
    draw(page, '__________', 270, 190);
    draw(page, 'Name: Riley Chen', 48, 172);
    draw(page, 'Company / Social Media Brand: Chen Studio (@chenstudio)', 48, 154);
    draw(page, 'Email: riley@example.com', 48, 136);
  }
  return doc.save();
}

async function extractItems(bytes) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: bytes, disableWorker: true, isEvalSupported: false, useSystemFonts: true, verbosity: 0 }).promise;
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
        x: item.transform[4],
        y: item.transform[5],
        w: item.width || 40,
        h: item.height || 12,
        pageWidth: viewport.width,
        pageHeight: viewport.height,
      });
    }
  }
  return lines;
}

function summarize(fields) {
  return fields
    .filter((f) => f.field_type === 'signature' || f.field_type === 'date' || f.field_type === 'initials')
    .map((f) => [f.page, f.field_type, f.role].join(':'))
    .sort()
    .join('|');
}

(async () => {
  const { agrDetectFieldsFromLines, agrSliceBox } = loadDetector();
  const bytes = await syntheticVendorPdf();
  const serverLines = await extractItems(bytes);
  const browserLines = serverLines.map((line) => Object.assign({}, line));
  const labels = serverLines.filter((line) => /^(By:|Signature:|Date:|Creator initials:|SouthBridge initials:)$/.test(line.text.trim()));
  const underscores = serverLines.filter((line) => /^_{3,}$/.test(line.text.trim()));
  assert(labels.length >= 6, 'fixture did not split labels from underscore runs');
  assert(underscores.length >= 9, 'fixture did not emit separate underscore runs');

  const serverFields = agrDetectFieldsFromLines(serverLines, 'vendor');
  const browserFields = agrDetectFieldsFromLines(browserLines, 'vendor');
  assert(summarize(serverFields) === summarize(browserFields), 'server and browser detection disagreed');

  const signatures = serverFields.filter((f) => f.field_type === 'signature');
  const dates = serverFields.filter((f) => f.field_type === 'date');
  assert(signatures.length === 3, 'expected 3 signatures, got ' + signatures.length + ' ' + signatures.map((f) => f.role).join(','));
  assert(signatures.some((f) => f.role === 'customer' && f.page === 3), 'missing creator signature');
  assert(signatures.some((f) => f.role === 'matt' && f.page === 3), 'missing Matt signature');
  assert(signatures.some((f) => f.role === 'adam' && f.page === 3), 'missing Adam signature');
  assert(dates.length === 3, 'expected 3 dates, got ' + dates.length + ' ' + dates.map((f) => f.role).join(','));
  assert(dates.filter((f) => f.role === 'customer').length === 1, 'creator date was not assigned once');
  assert(dates.filter((f) => f.role === 'matt').length === 1, 'Matt date was not assigned once');
  assert(dates.filter((f) => f.role === 'adam').length === 1, 'Adam date was not assigned once');
  for (let page = 1; page <= 3; page++) {
    assert(serverFields.some((f) => f.page === page && f.field_type === 'initials' && f.role === 'customer'), 'missing creator initials on page ' + page);
  }
  assert(!serverFields.some((f) => f.field_type === 'name'), 'printed names should stay uncovered');
  for (let i = 0; i < serverFields.length; i++) {
    for (let j = i + 1; j < serverFields.length; j++) {
      const a = serverFields[i], b = serverFields[j];
      if (a.page !== b.page) continue;
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      assert(!(w > 2 && h > 2), 'fields overlap: ' + a.label + ' and ' + b.label);
    }
  }
  const brand = serverFields.find((f) => f.merge_var === 'business_name' && f.page === 3);
  assert(brand && brand.x > 48, 'brand field still covers the printed label');
  const page3 = serverLines.find((line) => line.page === 3 && /Company \/ Social Media Brand:/.test(line.text));
  const emailLine = serverLines.find((line) => line.page === 3 && /^Email:/.test(line.text));
  assert(page3 && emailLine, 'fixture missing the brand or email line');
  const brandAt = page3.text.indexOf('Chen Studio');
  const handleAt = page3.text.indexOf('@chenstudio');
  const emailAt = emailLine.text.indexOf('riley@example.com');
  const brandBox = agrSliceBox(page3, brandAt, brandAt + 'Chen Studio'.length);
  const handleBox = agrSliceBox(page3, handleAt, handleAt + '@chenstudio'.length);
  const emailBox = agrSliceBox(emailLine, emailAt, emailAt + 'riley@example.com'.length);
  const handle = serverFields.find((f) => f.merge_var === 'social_handle' && f.page === 3);
  const email = serverFields.find((f) => f.merge_var === 'email' && f.page === 3);
  assert(brand && Math.abs(brand.x - brandBox.x) < 0.6 && Math.abs(brand.w - brandBox.w) < 0.8, 'brand cover does not match the printed brand run');
  assert(handle && Math.abs(handle.x - handleBox.x) < 0.6 && Math.abs(handle.w - handleBox.w) < 0.8, 'handle cover does not match the printed handle run');
  assert(email && Math.abs(email.x - emailBox.x) < 0.6 && Math.abs(email.w - emailBox.w) < 0.8, 'email cover does not match the printed email run');
  assert(handle.x > brand.x + brand.w, 'handle cover overlaps the brand cover');
  assert(handle.x + handle.w < page3.x + page3.w - 1, 'handle cover extends past the printed handle');
  console.log('agreement-detect-check ok');
  console.log(summarize(serverFields));
})().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
