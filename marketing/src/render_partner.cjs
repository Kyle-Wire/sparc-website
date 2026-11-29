// node src/render_partner.cjs -> ../print/partner-handout-<code>.pdf and ../preview/partner-handout-<code>.png
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const B = path.join(__dirname, '..', 'build-partner');
const codes = JSON.parse(fs.readFileSync(path.join(B, 'manifest.json')));
(async () => {
  const br = await chromium.launch();
  for (const c of codes) {
    const n = `partner-handout-${c}`;
    const pg = await br.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 });
    await pg.goto('file://' + path.join(B, n + '.html'));
    await pg.evaluate(() => document.fonts.ready);
    await pg.pdf({ path: path.join(__dirname, '..', 'print', n + '.pdf'), width: '8.5in', height: '11in', printBackground: true });
    await pg.screenshot({ path: path.join(__dirname, '..', 'preview', n + '.png') });
    await pg.close();
    console.log(n);
  }
  await br.close();
})();
