// Prints da mesa multijogador: escolhe a mesa (MESA=ffa3|ffa4|2v2), começa contra a IA e deixa a IA jogar alguns turnos.
// Uso: MESA=ffa4 node scripts/mpshot.mjs <pasta> [segundos]
import { chromium } from 'playwright-core';
import { executablePath } from './browser.mjs';
const OUT = process.argv[2] || '.';
const SECS = Number(process.argv[3] || 30);
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 1600), height: Number(process.env.H || 900) } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('file://' + process.cwd() + '/dist/riftbound-mesa.html');
await page.click('[data-act=mode][data-mode=ai]');
await page.click(`[data-act=table][data-table="${process.env.MESA || "ffa4"}"]`);
await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/setup.png` });
await page.click('button[type=submit]');
await page.waitForSelector('.tt-mat');
// o humano (assento 0) passa/encerra sempre que for a vez dele; a IA joga o resto
const t0 = Date.now();
let k = 0;
while (Date.now() - t0 < SECS * 1000) {
  await page.waitForTimeout(400);
  const st = await page.evaluate(() => {
    const g = window.__rb?.game;
    if (!g) return null;
    const d = g.current;
    return { over: g.engine.winner !== null || !d, p: d?.player, kind: d?.kind, turn: g.engine.turn, opts: d?.options.map((o) => o.id) };
  });
  if (!st || st.over) break;
  if (st.p === 0) {
    await page.evaluate(() => {
      const g = window.__rb.game;
      const d = g.current;
      const pick = d.options.find((o) => o.id === 'pass') || d.options.find((o) => o.id === 'end') || null;
      window.__rb.answer(pick ? [pick.id] : d.options.slice(0, d.min).map((o) => o.id));
    });
  }
  if (++k % 25 === 0) await page.screenshot({ path: `${OUT}/t${k}.png` });
}
await page.screenshot({ path: `${OUT}/final.png` });
const info = await page.evaluate(() => {
  const e = window.__rb.game.engine;
  return { turn: e.turn, pts: e.pl.map((p) => p.points), winner: e.winner, mode: e.cfg.mode };
});
console.log(JSON.stringify(info), errors.length ? 'ERROS: ' + errors.slice(0, 5).join(' | ') : 'sem erros');
await browser.close();
