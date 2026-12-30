// Draws a picture of every chart (public/bilder/<language>/), and the 1200 × 630 image shown when a part page is
// shared. Run with: npm run chartimages (it builds the site first). It opens the built pages and photographs
// the charts with their headline, intro, "Läs så här" note, years, source and web address, so a picture always
// says the same as the page. Only pages that have changed are redrawn; `-- --all` redraws everything, which is
// needed after a change to this file or to the styles.
// Needs Playwright with Chromium, like scripts/og-image.cjs. It is not a project dependency.
const { chromium } = require('playwright');
const fs = require('node:fs');
const http = require('node:http');
const sharp = require('sharp');
const path = require('node:path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const serve = () =>
  new Promise((ready) => {
    const server = http.createServer((req, res) => {
      let file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (file.endsWith(path.sep)) file = path.join(file, 'index.html');
      if (!file.startsWith(dist) || !fs.existsSync(file)) return res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => ready(server));
  });

const CSS = `
html { scroll-behavior: auto; }
body.pic > :not(.card) { display: none !important; }
.card { width: 1200px; background: #fff; border-top: 12px solid var(--ink); }
.card a { color: inherit !important; text-decoration: none; }
.card p { margin: 0; }
.card .title { text-wrap: balance; }
.card .mark.bar-swatch { width: 14px !important; height: 12px !important; }
.card .image-link, .card .controls, .card .tooltip { display: none !important; }
.card.full { padding: 40px 80px 36px; display: flex; flex-direction: column; gap: 20px; }
.card.full .title { font: 500 38px/1.15 var(--font-serif); }
.card.full .lead { font: 400 20px/1.45 var(--font-serif); color: var(--text-body); }
.card.full .body { display: flex; flex-direction: column; gap: 16px; }
.card.full .body.part, .card.full .body .part, .card.full .body .small-multiples, .card.full .body.sex-chart { border-top: 0 !important; padding-top: 0 !important; margin-top: 0 !important; }
.card .small { font-size: 14px; line-height: 1.5; color: var(--text-muted); }
.card .foot { display: flex; justify-content: space-between; border-top: 2px solid var(--ink); padding-top: 14px; font-size: 16px; }
.card .foot b { font: 500 24px/1 var(--font-serif); }
.card.share { height: 630px; padding: 40px 48px 32px; display: grid; grid-template-columns: 452px 620px; grid-template-rows: 1fr auto; gap: 20px 32px; }
.card.share .left { display: flex; flex-direction: column; gap: 16px; min-height: 0; }
.card.share .title { font: 500 33px/1.14 var(--font-serif); }
.card.share .legend-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; font-size: 17px; line-height: 1.25; }
.card.share .caption { font-size: 15px; line-height: 1.4; color: var(--text-muted); margin-top: auto; }
.card.share .right { display: flex; align-items: center; min-height: 0; }
.card.share .foot { grid-column: 1 / -1; font-size: 18px; }
`;

/** Runs in the page: puts one chart on a card. Returns the texts, so a missing one stops the script. */
function buildCard({ id, share, address }) {
  const unit = document.querySelector(`[data-picture="${id}"]`);
  const holder = unit.closest('.sub-chart') ?? unit.closest('section.chapter');
  const section = unit.closest('section.chapter');
  const nested = unit.parentElement.closest('[data-picture]') !== null;
  const pick = (sel, from = holder) => [...from.querySelectorAll(sel)].find((e) => e.closest('.sub-chart, section.chapter') === holder);
  const el = (tag, cls, ...kids) => {
    const e = document.createElement(tag);
    e.className = cls;
    e.append(...kids);
    return e;
  };
  // Never break a line inside a period such as 2000–2015.
  const keep = (text) => text.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');
  // A chart placed inside another picture's block has its own picture.
  const inner = [...unit.querySelectorAll('[data-picture]')];
  let title = holder.querySelector('h2, h3').textContent.trim();
  let lead = pick('.intro, .sub-intro')?.textContent.trim() ?? '';
  if (nested) {
    const own = unit.querySelector('.small-title, .chart-heading');
    title = unit.dataset.pictureTitle ?? own.textContent.trim();
    own.remove();
    const sub = unit.querySelector('.small-sub');
    lead = sub?.textContent.trim() ?? '';
    sub?.remove();
  }
  inner.forEach((e) => e.remove());
  // Sentences in the note that are about another of the chapter's charts.
  holder.querySelectorAll('[data-picture-only]').forEach((e) => e.dataset.pictureOnly !== id && e.remove());
  const kicker = el('p', 'kicker', section.querySelector('.kicker').textContent.trim());
  const foot = el('div', 'foot', el('b', '', 'Brottsfokus'), el('span', '', address));
  const heading = el('p', 'title', keep(title));
  const source = pick('.source');
  const card = el('div', `card chart-block ${share ? 'share' : 'full'}`);
  if (share) {
    const legend = unit.querySelector('.legend-list');
    const right = el('div', 'right', unit.querySelector('.chart'));
    card.append(el('div', 'left', kicker, heading, legend, el('p', 'caption', keep(document.querySelector('main').dataset.shareCaption))), right, foot);
  } else {
    // Which study, and the years it covers, from the "Om uppgifterna" panel.
    // In a chapter with several studies, only the ones this chart's source line names.
    const rows = [...section.querySelectorAll('.facts tbody tr')].map((tr) => [...tr.cells].map((c) => c.textContent.trim()));
    const named = rows.filter(([study]) => source.textContent.includes(study.split(/[\s,]/)[0]));
    const years = (named.length ? named : rows).map(([study, period]) => `${period} (${study})`).join('. ');
    unit.classList.add('body');
    unit.style.display = 'flex';
    const label = section.querySelector('.facts th:nth-child(2)').textContent.trim();
    card.append(kicker, heading, ...(lead ? [el('p', 'lead', keep(lead))] : []), unit, pick('.note'), el('p', 'small', `${label}: ${years}.`), el('p', 'small', source.textContent.trim().replace(/\s+/g, ' ')), foot);
  }
  document.body.classList.add('pic');
  document.body.append(card);
  return { title, source: source.textContent.trim(), charts: card.querySelectorAll('.chart').length };
}

const settle = (page) => page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))));

(async () => {
  const { pictureHash, RECORD } = await import('./chart-image-check.mjs');
  const record = JSON.parse(fs.readFileSync(path.join(root, RECORD), 'utf-8'));
  const all = process.argv.includes('--all');
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();

  const drawPage = async (pagePath) => {
    const html = fs.readFileSync(path.join(dist, pagePath, 'index.html'), 'utf-8');
    const sha = pictureHash(html);
    const shareFile = html.match(/property="og:image" content="https:\/\/[^/]+(\/bilder\/[^"]+)"/)[1];
    // Each chart's id and file, read from the page's own links.
    const files = [...html.matchAll(/data-image-id="([^"]+)" href="([^"]+)"/g)].map(([, id, file]) => ({ id, file }));
    const wanted = [...files, { id: html.match(/data-share-chapter="([^"]+)"/)[1], file: shareFile, share: true }];
    if (!all && record[pagePath] === sha && wanted.every((w) => fs.existsSync(path.join(root, 'public', w.file)))) return;
    const context = await browser.newContext({ viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 2 });
    const shareContext = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    const address = `brottsfokus.xyz${pagePath}`;
    for (const { id, file, share } of wanted) {
      const page = await (share ? shareContext : context).newPage();
      await page.goto(origin + pagePath, { waitUntil: 'load' });
      await page.addStyleTag({ content: CSS });
      const info = await page.evaluate(buildCard, { id, share, address });
      if (!info.title || !info.source || !info.charts) throw new Error(`${pagePath} ${id}: the picture lacks a title, a source or a chart`);
      if (share) {
        // Larger text if the chart fits when drawn as on a phone, otherwise the wide drawing scaled to fit.
        await settle(page);
        // A long headline gets a smaller size.
        await page.evaluate(() => {
          const left = document.querySelector('.card .left');
          const title = left.querySelector('.title');
          for (let size = 33; left.scrollHeight > left.clientHeight && size > 26; size -= 1) title.style.fontSize = `${size}px`;
        });
        // Draw the chart at a few widths, scaled to fit, and keep the one with the largest text.
        const fit = [];
        const draw = async (width, zoom) => {
          await page.evaluate(([w, z]) => { document.querySelector('.card .chart').style.cssText = `width:${w}px;zoom:${z};margin:0 auto;flex:none`; }, [width, zoom]);
          await settle(page);
        };
        for (const width of [420, 500, 620, 780, 900]) {
          await draw(width, 1);
          // Long row labels can start outside a narrow chart.
          const [h, cut] = await page.evaluate(() => {
            const c = document.querySelector('.card .chart');
            const left = c.getBoundingClientRect().left;
            return [c.offsetHeight, [...c.querySelectorAll('text')].some((t) => t.getClientRects().length && t.getBoundingClientRect().left < left - 1)];
          });
          if (!cut) fit.push({ width, zoom: Math.min(620 / width, 480 / h, 1.24) });
        }
        const best = fit.sort((x, y) => y.zoom - x.zoom || y.width - x.width)[0];
        if (!best) throw new Error(`${pagePath} ${id}: a label is cut off at every width`);
        await draw(best.width, best.zoom);
      }
      await settle(page);
      const problem = await page.evaluate(() => {
        const card = document.querySelector('.card');
        const left = card.querySelector('.left');
        // Row labels that start outside their chart are cut off.
        const cut = [...card.querySelectorAll('.chart svg')].some((svg) => {
          const box = svg.getBoundingClientRect();
          return box.width > 0 && [...svg.querySelectorAll('text')].some((t) => t.getBoundingClientRect().left < box.left - 1);
        });
        return cut || card.scrollWidth > card.clientWidth || (left && left.scrollHeight > left.clientHeight + 1);
      });
      if (problem) throw new Error(`${pagePath} ${id}: a text does not fit in the picture`);
      const out = path.join(root, 'public', file);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      // 128 colours are plenty for flat charts and text, and make the files a third of the size.
      await sharp(await page.locator('.card').screenshot()).png({ palette: true, colours: 128, effort: 10 }).toFile(out);
      await page.close();
    }
    await context.close();
    await shareContext.close();
    record[pagePath] = sha;
    console.log(`${pagePath}: ${wanted.length} pictures`);
  };

  const pages = Object.keys(record);
  // A few pages at a time.
  await Promise.all([0, 1, 2, 3].map(async () => { while (pages.length) await drawPage(pages.shift()); }));
  await browser.close();
  server.close();
  fs.writeFileSync(path.join(root, RECORD), JSON.stringify(record, null, 2) + '\n');
})().catch((e) => { console.error(e); process.exit(1); });
