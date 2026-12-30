#!/usr/bin/env node
// Assemble the recovered live Worker plus the agreements module.
// Bundles pdf-lib into the Worker. Does not deploy and does not write KV.
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..');
const live = fs.readFileSync(path.join(ROOT, 'cf/live-worker.js'), 'utf8');
const agr = fs.readFileSync(path.join(ROOT, 'cf/agreement-detect.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'cf/agreements-src.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'cf/agreements-docs.js'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'cf/agreements-connect.js'), 'utf8');
const pdfjs = fs.readFileSync(path.join(ROOT, 'node_modules/pdfjs-dist/legacy/build/pdf.min.mjs'), 'utf8');
const pdfjsWorker = fs.readFileSync(path.join(ROOT, 'node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs'), 'utf8');
const pdfjsAssets = 'function agrPdfJsAsset(path){const body=path.indexOf("worker")>=0?' + JSON.stringify(pdfjsWorker) + ':' + JSON.stringify(pdfjs) + ';return new Response(body,{headers:{"content-type":"text/javascript; charset=utf-8","cache-control":"public, max-age=3600","x-content-type-options":"nosniff"}});}\n';
if (!live.includes('export default {')) {
  console.error('cf/live-worker.js is missing export default');
  process.exit(1);
}
const combined = "import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';\nimport { WorkerMessageHandler } from 'pdfjs-dist/legacy/build/pdf.worker.mjs';\nglobalThis.pdfjsWorker = { WorkerMessageHandler };\n" + live.replace('export default {', () => pdfjsAssets + agr + '\nexport default {');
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
