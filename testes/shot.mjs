import { chromium } from 'playwright';
const [,, url, out, w, h, scroll] = process.argv;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(String(e)));
await p.goto(url, { waitUntil: 'networkidle' });
if (scroll) { await p.evaluate(y => window.scrollTo(0, y), +scroll); await p.waitForTimeout(600); }
await p.screenshot({ path: out });
console.log('erros:', errs.length ? errs : 'nenhum');
await b.close();
