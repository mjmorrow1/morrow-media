#!/usr/bin/env node
// Assemble the recovered live Worker plus the agreements module.
// Bundles pdf-lib into the Worker. Does not deploy and does not write KV.
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..');
const live = fs.readFileSync(path.join(ROOT, 'cf/live-worker.js'), 'utf8');
const agr = fs.readFileSync(path.join(ROOT, 'cf/agreements-src.js'), 'utf8');
if (!live.includes('export default {')) {
  console.error('cf/live-worker.js is missing export default');
  process.exit(1);
}
const combined = live.replace('export default {', () => agr + '\nexport default {');
const built = esbuild.buildSync({
  stdin: { contents: combined, resolveDir: ROOT, sourcefile: 'worker-agreements.js', loader: 'js' },
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  mainFields: ['module', 'main'],
  write: false,
  logLevel: 'silent',
});
const out = built.outputFiles[0].text;
fs.writeFileSync(path.join(ROOT, 'cf/worker.js'), out);
fs.writeFileSync(path.join(ROOT, 'cf/worker.mjs'), out);
console.log('Wrote cf/worker.js and cf/worker.mjs');
