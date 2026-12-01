// Exports the business card in print/business-card/ as print PDFs into export/business-card/.
// Run: npm run export-business-card -- [--bleed=3] [--profile=fogra39|fogra51] [--rgb-only]
//
// 1. Puppeteer renders card.html to an RGB PDF (page 1 front, page 2 back, trim 85 x 55 mm plus bleed).
// 2. Ghostscript converts it to CMYK with the ECI profile, turns text into outlines and writes a
//    PDF/X-3 with TrimBox and BleedBox. Dark ink on the back (text, icons, QR) is set to pure K.
// Needs Ghostscript (C:/Program Files/gs/*/bin/gswin64c.exe or on PATH) and the ECI profiles in
// print/business-card/icc/ (ISOcoated_v2_300_eci.icc, PSOcoated_v3.icc from eci.org, not committed).

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const QR = require('qrcode');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'print/business-card/card.html');
const ICC_DIR = path.join(ROOT, 'print/business-card/icc');
const OUT_DIR = path.join(ROOT, 'export/business-card');
const PROFILES = {
  fogra39: { file: 'ISOcoated_v2_300_eci.icc', id: 'FOGRA39', name: 'ISO Coated v2 300% (ECI)' },
  fogra51: { file: 'PSOcoated_v3.icc', id: 'FOGRA51', name: 'PSO Coated v3' },
};
const MM = 72 / 25.4;

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v === undefined ? true : v];
}));
const bleed = Number(args.bleed ?? 3);
const profile = PROFILES[args.profile ?? 'fogra39'];
if (!(bleed >= 0 && bleed <= 5)) throw new Error('--bleed must be between 0 and 5 (mm)');
if (!profile) throw new Error(`--profile must be one of ${Object.keys(PROFILES).join(', ')}`);

function qrSvg(text, fg) {
  const m = QR.create(text, { errorCorrectionLevel: 'M' }).modules;
  const q = 4;
  let d = '';
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++)
    if (m.get(x, y)) d += `M${x + q} ${y + q}h1v1h-1z`;
  const n = m.size + 2 * q;
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}" fill="${fg}"/></svg>`;
}

function findGhostscript() {
  const base = 'C:/Program Files/gs';
  if (fs.existsSync(base)) {
    const versions = fs.readdirSync(base).filter(d => d.startsWith('gs')).sort().reverse();
    for (const v of versions) {
      const exe = path.join(base, v, 'bin/gswin64c.exe');
      if (fs.existsSync(exe)) return exe;
    }
  }
  for (const exe of ['gswin64c', 'gs']) {
    try { execFileSync(exe, ['--version'], { stdio: 'ignore' }); return exe; } catch {}
  }
  return null;
}

async function renderRgb(rgbPdf) {
  const { default: puppeteer } = await import('puppeteer');
  const browser = await puppeteer.launch({ headless: true, args: ['--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(SRC).href, { waitUntil: 'networkidle0' });
    // Chrome rounds the PDF page up to a few hundredths of a point, so each sheet fills the whole
    // printed page (100vw x 100vh) and Ghostscript later cuts the media back to the exact size.
    await page.addStyleTag({ content: `:root { --b: ${bleed}mm; } @page { size: ${85 + 2 * bleed}mm ${55 + 2 * bleed}mm; margin: 0; }
      @media print { .page { width: 100vw; height: 100vh; } }` });
    // The inline script drew the floor and dots for the default bleed; redraw for this one.
    await page.evaluate(() => {
      document.querySelectorAll('svg.art').forEach(s => { s.innerHTML = ''; });
      const s = [...document.scripts].find(x => !x.src);
      (0, eval)(s.textContent);
    });
    const codes = await page.$$eval('.qr[data-url]', els => els.map(e => [e.dataset.url, e.dataset.fg]));
    const svgs = codes.map(([url, fg]) => qrSvg(url, fg));
    await page.$$eval('.qr[data-url]', (els, svgs) => els.forEach((e, i) => { e.innerHTML = svgs[i]; }), svgs);
    await page.evaluate(() => document.fonts.ready);

    await page.pdf({ path: rgbPdf, preferCSSPageSize: true, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });

    await page.setViewport({ width: 600, height: 900, deviceScaleFactor: 4 });
    const trims = await page.$$('.trim');
    const sides = ['vorderseite', 'rueckseite'];
    for (let i = 0; i < trims.length; i++)
      await trims[i].screenshot({ path: path.join(OUT_DIR, `preview_${sides[i]}_rgb.png`) });
  } finally {
    await browser.close();
  }
}

// pdfwrite ignores TrimBox settings for PDF input (distiller params and pdfmark alike), so the boxes are
// written as a standard incremental update: changed page objects, a new xref section and a /Prev trailer.
function setPageBoxes(pdfPath, trim, bleedBox) {
  const src = fs.readFileSync(pdfPath, 'latin1');
  const trailer = [...src.matchAll(/trailer\s*<<([\s\S]*?)>>\s*startxref\s*(\d+)/g)].pop();
  if (!trailer) throw new Error('No classic trailer found in the CMYK PDF');
  const keep = ['Size', 'Root', 'Info', 'ID'].map(k => (trailer[1].match(new RegExp(`/${k}\\s*(\\[[^\\]]*\\]|\\d+ \\d+ R|\\d+)`)) || [])[0]).filter(Boolean);
  const fmt = r => `[${r.map(v => v.toFixed(3)).join(' ')}]`;
  let out = src.endsWith('\n') ? '' : '\n';
  const entries = [];
  for (const m of src.matchAll(/(\d+) 0 obj\s*(<<\/Type\s*\/Page(?!s)[\s\S]*?)endobj/g)) {
    const dict = m[2].replace(/\/TrimBox\s*\[[^\]]*\]/, `/TrimBox ${fmt(trim)}`).replace(/\/BleedBox\s*\[[^\]]*\]/, `/BleedBox ${fmt(bleedBox)}`);
    entries.push([Number(m[1]), src.length + out.length]);
    out += `${m[1]} 0 obj\n${dict}endobj\n`;
  }
  if (!entries.length) throw new Error('No page objects found in the CMYK PDF');
  const xref = src.length + out.length;
  out += 'xref\n' + entries.map(([n, o]) => `${n} 1\n${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< ${keep.join(' ')} /Prev ${trailer[2]} >>\nstartxref\n${xref}\n%%EOF\n`;
  fs.appendFileSync(pdfPath, out, 'latin1');
}

// Printers want small dark text in pure K. Ghostscript's -dBlackText has no effect with pdfwrite, so on the
// back page every fill or stroke as dark as the ink (text, icons, QR) is rewritten from a four-colour build
// to 0 0 0 1. The replacement is padded to the same byte length, which keeps the xref offsets valid.
function inkToPureBlack(pdfPath) {
  const src = fs.readFileSync(pdfPath, 'latin1');
  let n = 0;
  const out = src.replace(/(?<![\d.])(\d*\.?\d+) (\d*\.?\d+) (\d*\.?\d+) (\d*\.?\d+) ([kK])(?=\s)/g, (m, c, mg, y, k, op) => {
    if (Number(k) < 0.6 || Number(c) < 0.4) return m;
    n++;
    return '0 0 0 1'.padEnd(m.length - 1) + op;
  });
  if (!n) throw new Error('Back page: no ink colour found to convert to pure K');
  fs.writeFileSync(pdfPath, out, 'latin1');
}

function toCmyk(gs, rgbPdf, outPdf) {
  const icc = path.join(ICC_DIR, profile.file).replace(/\\/g, '/');
  if (!fs.existsSync(icc)) throw new Error(`ICC profile missing: ${icc} (download from eci.org)`);
  const tmp = path.join(OUT_DIR, 'tmp');
  fs.mkdirSync(tmp, { recursive: true });
  const common = [
    '-dBATCH', '-dNOPAUSE', '-dQUIET', '-dSAFER', `--permit-file-read=${path.dirname(icc)}/`,
    '-sDEVICE=pdfwrite', '-dNoOutputFonts', '-sColorConversionStrategy=CMYK',
    `-sOutputICCProfile=${icc}`, `-sDefaultCMYKProfile=${icc}`, '-dRenderIntent=1', '-dBlackPtComp=1',
    // Converting a shading to CMYK makes pdfwrite rasterise it; this budget keeps the gradients above 400 dpi.
    '-dMaxShadingBitmapSize=6000000',
    // Those bitmaps are JPEG; Flate would be lossless but makes pdfwrite drop the shadings, so use maximum JPEG quality.
    '-dDownsampleColorImages=false',
  ];
  const jpegMax = '<< /ColorACSImageDict << /QFactor 0.15 /Blend 1 /HSamples [1 1 1 1] /VSamples [1 1 1 1] >> >> setdistillerparams';
  // Front: plain conversion. Back: uncompressed, so its ink colour can be rewritten to pure K below.
  const front = path.join(tmp, 'front.pdf'), back = path.join(tmp, 'back.pdf');
  execFileSync(gs, [...common, '-dFirstPage=1', '-dLastPage=1', `-sOutputFile=${front}`, '-c', jpegMax, '-f', rgbPdf]);
  execFileSync(gs, [...common, '-dCompressPages=false', '-dFirstPage=2', '-dLastPage=2', `-sOutputFile=${back}`, '-c', jpegMax, '-f', rgbPdf]);
  inkToPureBlack(back);

  const pdfxDef = path.join(tmp, 'pdfx_def.ps');
  fs.writeFileSync(pdfxDef, `%!
[ /GTS_PDFXVersion (PDF/X-3:2002) /Title (Visitenkarte Moritz Grauer) /Trapped /False /DOCINFO pdfmark
/ICCProfile (${icc}) def
[/_objdef {icc_PDFX} /type /stream /OBJ pdfmark
[{icc_PDFX} << /N 4 >> /PUT pdfmark
[{icc_PDFX} ICCProfile (r) file /PUT pdfmark
[/_objdef {OutputIntent_PDFX} /type /dict /OBJ pdfmark
[{OutputIntent_PDFX} <<
  /Type /OutputIntent /S /GTS_PDFX
  /OutputCondition (${profile.name})
  /OutputConditionIdentifier (${profile.id})
  /RegistryName (http://www.color.org)
  /Info (${profile.name})
  /DestOutputProfile {icc_PDFX}
>> /PUT pdfmark
[{Catalog} << /OutputIntents [ {OutputIntent_PDFX} ] >> /PUT pdfmark
`);
  // Fixed media at the exact sheet size; the PDF page origin is bottom left, so shift the content
  // down by Chrome's surplus height to keep the top edge (and with it the trim) in place.
  const w = (85 + 2 * bleed) * MM, h = (55 + 2 * bleed) * MM;
  const media = fs.readFileSync(rgbPdf, 'latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+[\d.]+\s+([\d.]+)\s*\]/);
  if (!media) throw new Error('MediaBox not found in the RGB PDF');
  const chromeH = Number(media[1]);
  const dy = (chromeH - h).toFixed(4);
  execFileSync(gs, [
    ...common, '-dPDFX=3', `-sOutputFile=${outPdf}`,
    '-dFIXEDMEDIA', `-dDEVICEWIDTHPOINTS=${w.toFixed(3)}`, `-dDEVICEHEIGHTPOINTS=${h.toFixed(3)}`, '-dModifiesPageSize',
    '-c', `<< /Install { 0 ${-dy} translate } >> setpagedevice ${jpegMax}`,
    '-f', pdfxDef, front, back,
  ]);
  fs.rmSync(tmp, { recursive: true, force: true });
  const o = bleed * MM;
  setPageBoxes(outPdf, [o, o, w - o, h - o], [0, 0, w, h]);

  // Soft proof of the CMYK file, cropped to the trim, so the previews show what the press gets.
  const proof = path.join(OUT_DIR, 'proof_%d.png');
  execFileSync(gs, ['-dBATCH', '-dNOPAUSE', '-dQUIET', '-dSAFER', `--permit-file-read=${path.dirname(icc)}/`,
    '-sDEVICE=png16m', '-r600', '-dUseTrimBox', `-sDefaultCMYKProfile=${icc}`, `-sOutputFile=${proof}`, outPdf]);
  fs.renameSync(path.join(OUT_DIR, 'proof_1.png'), path.join(OUT_DIR, `preview_vorderseite_${profile.id.toLowerCase()}.png`));
  fs.renameSync(path.join(OUT_DIR, 'proof_2.png'), path.join(OUT_DIR, `preview_rueckseite_${profile.id.toLowerCase()}.png`));
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tag = `${bleed}mm`;
  const rgbPdf = path.join(OUT_DIR, `Visitenkarte_RGB_beschnitt-${tag}.pdf`);
  await renderRgb(rgbPdf);
  console.log(`  Saved ${rgbPdf}`);
  if (args['rgb-only']) return;

  const gs = findGhostscript();
  if (!gs) {
    console.warn('  Ghostscript not found: only the RGB PDF was written.');
    return;
  }
  const cmykPdf = path.join(OUT_DIR, `Visitenkarte_${profile.id}_beschnitt-${tag}.pdf`);
  toCmyk(gs, rgbPdf, cmykPdf);
  console.log(`  Saved ${cmykPdf} (PDF/X-3, ${profile.name}, text as outlines)`);
}

main().catch(err => { console.error(err); process.exit(1); });
