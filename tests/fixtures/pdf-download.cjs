// Inspect this application's uncompressed text commands without requiring a PDF reader in CI.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

function readDownloadedPdf(file) {
  const pdf = fs.readFileSync(file, 'latin1');
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /%%EOF\n$/);
  assert.match(pdf, /\/MediaBox \[0 0 595\.28 841\.89\]/);
  const pageCount = Number(pdf.match(/\/Type \/Pages \/Count (\d+)/)?.[1]);
  assert.ok(pageCount > 0);
  const labels = [];
  for (const line of pdf.split('\n')) {
    const unicode = line.match(/^\/Span << \/ActualText <feff([0-9a-f]+)>/);
    if (unicode) labels.push(Buffer.from(unicode[1], 'hex').swap16().toString('utf16le'));
    const literal = line.match(/^q [0-9. ]+ rg BT \/F1 [0-9.]+ Tf 1 0 0 1 [0-9. ]+ Tm \(((?:\\.|[^\\()])*)\) Tj ET Q$/);
    if (literal) labels.push(literal[1].replace(/\\([\\()])/g, '$1'));
  }
  assert.ok(labels.length > 0);
  return {pdf, pageCount, labels};
}

module.exports = {readDownloadedPdf};
