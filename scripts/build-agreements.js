#!/usr/bin/env node
// Assemble the recovered live Worker plus the agreements module.
// Does not deploy and does not write KV.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const live = fs.readFileSync(path.join(ROOT, 'cf/live-worker.js'), 'utf8');
const agr = fs.readFileSync(path.join(ROOT, 'cf/agreements-src.js'), 'utf8');
if (!live.includes('export default {')) {
  console.error('cf/live-worker.js is missing export default');
  process.exit(1);
}
const out = live.replace('export default {', () => agr + '\nexport default {');
fs.writeFileSync(path.join(ROOT, 'cf/worker.js'), out);
fs.writeFileSync(path.join(ROOT, 'cf/worker.mjs'), out);
console.log('Wrote cf/worker.js and cf/worker.mjs');
