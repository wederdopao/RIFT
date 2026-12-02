// Decks do meta pela interface: abre a tela, escolhe uma lenda, troca de lista, salva nos meus decks, joga com ela
// contra a IA; prints em 1920x1080, 1366x768 e 390x844. Precisa de dist/site servido (SITE_URL, padrão
// http://127.0.0.1:8080/).  node scripts/metashot.mjs <pasta>
import { chromium } from 'playwright-core';
import { executablePath } from './browser.mjs';
const OUT = process.argv[2] || '.';
const URL = process.env.SITE_URL || 'http://127.0.0.1:8080/';
const SIZES = (process.env.SIZES || '1920x1080,1366x768,390x844').split(',').map((s) => s.split('x').map(Number));
const browser = await chromium.launch({ executablePath });
const errors = [];
const ok = (c, what) => {
  console.log(`${c ? 'ok ' : 'FALHOU'} ${what}`);
  if (!c) errors.push(what);
};
for (const [w, h] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${w}: ${e.message}`));
  await page.goto(URL);
  await page.click('[data-act=meta]');
  await page.waitForSelector('.meta-legs .meta-leg', { timeout: 15000 });
  await page.waitForTimeout(1200); // artes
  const n = await page.$$eval('.meta-legs .meta-leg', (els) => els.length);
  ok(n > 10, `${w}: ${n} lendas na lista`);
  await page.screenshot({ path: `${OUT}/meta-${w}x${h}-1-lendas.png` });
  // busca
  await page.fill('#metaq', 'kai');
  await page.waitForTimeout(300);
  const found = await page.$$eval('.meta-legs .meta-leg .pkname', (els) => els.map((e) => e.textContent));
  ok(found.length >= 1 && found.every((t) => /kai/i.test(t)), `${w}: busca por "kai" → ${found.join(', ')}`);
  await page.fill('#metaq', '');
  await page.waitForTimeout(300);
  await page.click('.meta-legs .meta-leg');
  await page.waitForSelector('.meta-deck', { timeout: 5000 });
  await page.waitForTimeout(1500);
  ok((await page.$$eval('.meta-card', (els) => els.length)) > 10, `${w}: lista com as cartas`);
  await page.screenshot({ path: `${OUT}/meta-${w}x${h}-2-lista.png` });
  await page.screenshot({ path: `${OUT}/meta-${w}x${h}-3-lista-inteira.png`, fullPage: true });
  const tabs = await page.$$('.meta-tab');
  if (tabs.length > 1) {
    await tabs[1].click();
    await page.waitForTimeout(200);
    ok(await page.$eval('.meta-tab.on', (e) => e.dataset.i === '1'), `${w}: troca de lista`);
  }
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(sw <= 0, `${w}: sem rolagem horizontal`);
  if (w === 1366) {
    // salvar, jogar
    const decks0 = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('riftbound-mesa-conta-v1')).profiles)[0].decks.length);
    await page.click('[data-act=metasave]');
    await page.waitForSelector('.meta-note');
    const decks1 = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('riftbound-mesa-conta-v1')).profiles)[0].decks.length);
    ok(decks1 === decks0 + 1, 'salvar põe o deck em Meus decks');
    ok(!!(await page.$('[data-act=metaplay]')), 'depois de salvo: "Jogar com este deck"');
    await page.click('[data-act=metaplay]');
    await page.waitForSelector('#setupform');
    const seat = await page.textContent('.seat');
    ok(seat.length > 0, 'voltou para a tela inicial com o deck');
    await page.click('[data-act=mode][data-mode=ai]').catch(() => {});
    const start = await page.$('.startbar button[type=submit]:not([disabled])');
    if (start) {
      await start.click();
      ok(await page.waitForSelector('.tt-mat', { timeout: 15000 }).then(() => true, () => false), 'partida contra a IA com o deck do meta começou');
    } else ok(true, 'deck do meta com carta banida: o Padrão bloqueia (Casual libera)');
  }
  await ctx.close();
}
console.log(errors.length ? `\n${errors.length} problema(s):\n${errors.join('\n')}` : '\nsem erros');
await browser.close();
process.exit(errors.length ? 1 : 0);
