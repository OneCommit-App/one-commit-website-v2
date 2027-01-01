import { checkFlows, limitToPreview } from './shoot/flows.mjs';
import { fileURLToPath } from 'node:url';
import { openBrowser } from './shoot/browser.mjs';
import { linkChecker } from './shoot/links.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { sitemapUrls, internalUrl, inspectDocument, documentFailures } from './shoot/checks.mjs';

const axePath = fileURLToPath(import.meta.resolve('axe-core/axe.min.js'));
const output = new URL('../.shots/', import.meta.url);
await mkdir(output, { recursive: true });
await Promise.all(['contact-sheet.png', 'report.json'].map((name) => rm(new URL(name, output), { force: true })));
const run = { generatedAt: new Date().toISOString(), gitHead: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() };
// Allocate a fresh loopback port so a stale/dev server cannot masquerade as this build.
const reservation = createServer();
reservation.listen(0, '127.0.0.1');
await once(reservation, 'listening');
const port = reservation.address().port;
await new Promise((resolve) => reservation.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const server = spawn('pnpm', ['exec', 'next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let serverLog = '';
server.stdout.on('data', (data) => { serverLog += data; });
server.stderr.on('data', (data) => { serverLog += data; });
const failures = [], captures = [], blockedRequests = [];
let browser;
async function stop() {
  await browser?.close();
  try { process.kill(-server.pid, 'SIGTERM'); } catch {}
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  stop().finally(() => process.exit(signal === 'SIGINT' ? 130 : 143));
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const reportError = (scope, error) => failures.push({ scope, error: String(error) });
try {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    if (server.exitCode !== null) throw new Error(`next start exited: ${serverLog}`);
    try { const response = await fetch(`${origin}/sitemap.xml`); if (response.ok) { ready = true; break; } } catch {}
    await sleep(500);
  }
  if (!ready) throw new Error(`next start did not become ready: ${serverLog}`);
  execFileSync(process.execPath, ['scripts/check-headers.mjs', origin], { stdio: 'inherit' });
  // Exercise the same build with real media, reduced motion and no JavaScript.
  // These checks deliberately reject any URL outside this loopback preview.
  execFileSync(process.execPath, [
    '--test', '--test-concurrency=1',
    'scripts/chapter-browser.test.mjs', 'scripts/faq-browser.test.mjs', 'scripts/film-browser.test.mjs',
    'scripts/riley-motion.test.mjs', 'scripts/score-story.test.mjs',
  ], {
    stdio: 'inherit',
    env: { ...process.env, OC_FILM_PREVIEW: origin, OC_FAQ_PREVIEW: origin, OC_SCORE_PREVIEW: origin },
  });
  execFileSync(process.execPath, ['scripts/school-divisions.test.mjs'], {
    stdio: 'inherit', env: { ...process.env, OC_DIVISION_PREVIEW: origin },
  });
  const urls = sitemapUrls(await (await fetch(`${origin}/sitemap.xml`)).text());
  const hosts = [...new Set(urls.flatMap((url) => { const host = new URL(url).hostname; return [host, host.replace(/^www\./, '')]; }))];
  const routes = urls.map((url) => internalUrl(url, origin, origin, hosts));
  browser = await openBrowser();
  await checkFlows(browser, origin);
  console.log('Recorded app chapters, menu, FAQ and beta fallback passed with and without JavaScript.');
  const links = new Map();
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({ viewport, colorScheme, reducedMotion: 'reduce', serviceWorkers: 'block' });
      await limitToPreview(context, origin, blockedRequests);
      const page = await context.newPage();
      let scope = '';
      // Safari logs a notice for any report-only policy without a report address. It is not a page error.
      const policyNotice = /delivered in report-only mode, but does not specify a 'report-(?:to|uri)'/;
      page.on('console', (message) => { if (message.type() === 'error' && !policyNotice.test(message.text())) reportError(scope, `console: ${message.text()}`); });
      page.on('pageerror', (error) => reportError(scope, `pageerror: ${error.message}`));
      for (const url of routes) {
        const path = new URL(url).pathname;
        scope = `${path} ${viewport.width}x${viewport.height} ${colorScheme}`;
        try {
          const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
          if (!response?.ok()) reportError(scope, `route HTTP ${response?.status()}`);
          await page.evaluate(() => document.fonts.ready);
          // Load lazy media before checking the page.
          await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) { scrollTo({top:y,behavior:'instant'}); await new Promise((r) => setTimeout(r, 70)); } scrollTo({top:0,behavior:'instant'}); });
          await page.waitForTimeout(400);
          const result = await page.evaluate(inspectDocument);
          await page.addScriptTag({ path: axePath });
          const violations = await page.evaluate(async () => {
            const audits = await window.axe.run(document, {
              runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
            });
            return audits.violations.map((rule) => ({
              id: rule.id, nodes: rule.nodes.map((n) => ({ target: n.target, reason: n.failureSummary })),
            }));
          });
          for (const violation of violations) reportError(scope, JSON.stringify(violation));
          const expectedCanonical = new URL(path, 'https://www.onecommit.us').href;
          // DOM link.href normalizes a bare origin with a trailing slash. A
          // meta content string does not. Compare their URL identities.
          if (![result.canonical, result.socialUrl].every((value) => value && new URL(value).href === expectedCanonical)) {
            reportError(scope, 'canonical or social URL mismatch');
          }
          if (!result.socialAlt || !result.twitterAlt) reportError(scope, 'missing social image alt');
          if (result.clipped.length) reportError(scope, 'clipped: ' + result.clipped.join(', '));
          if (result.broken.length) reportError(scope, 'broken: ' + result.broken.join(', '));
          documentFailures(result).forEach((error) => reportError(scope, error));
          for (const href of result.links) {
            const local = internalUrl(href, page.url(), origin, hosts);
            if (local && !links.has(local)) links.set(local, path);
          }
          const name = `${path === '/' ? 'home' : path.slice(1).replaceAll('/', '-')}-${viewport.width}-${colorScheme}`;
          await page.screenshot({ path: new URL(`${name}.png`, output).pathname, fullPage: true, animations: 'disabled' });
          await page.screenshot({ path: new URL(`${name}-viewport.png`, output).pathname, animations: 'disabled' });
          captures.push({ path, viewport, colorScheme, name });
          console.log(`Captured ${scope}`);
        } catch (error) { reportError(scope, error.message); }
      }
      await context.close();
    }
  }
  if (blockedRequests.length) reportError('network', JSON.stringify(blockedRequests));
  // Resolve same-site redirects locally, never following canonical redirects to production.
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const checkLink = linkChecker(context, origin, hosts);
  for (const [href, source] of links) {
    try { await checkLink(href); } catch (error) { reportError(`link from ${source}`, `${href.replace(origin, '')}: ${error.message}`); }
  }
  await context.close();
  const sheet = await browser.newPage({ viewport: { width: 1000, height: 2600 }, deviceScaleFactor: 1 });
  const cards = [];
  for (const path of routes.map((url) => new URL(url).pathname)) {
    for (const capture of captures.filter((item) => item.path === path)) {
      const data = (await readFile(new URL(`${capture.name}-viewport.png`, output))).toString('base64');
      cards.push(`<article><div>${capture.path} · ${capture.viewport.width} · ${capture.colorScheme}</div><img src="data:image/png;base64,${data}" alt="Screenshot"></article>`);
    }
  }
  await sheet.setContent(`<html><style>body{margin:0;padding:16px;background:#ddd;font:12px sans-serif}main{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}article{background:white;padding:8px}img{display:block;width:100%;height:200px;object-fit:contain}h1{font-size:20px}</style><h1>Sitemap route baseline · 390×844 / 1440×900 · light / dark</h1><main>${cards.join('')}</main></html>`);
  await sheet.screenshot({ path: new URL('contact-sheet.png', output).pathname, fullPage: true });
  await writeFile(new URL('report.json', output), JSON.stringify({ ...run, browser: browser.version(), routes: urls, captureCount: captures.length, internalLinksChecked: links.size, blockedRequests, failures }, null, 2));
} catch (error) {
  reportError('harness', error.stack);
  await writeFile(new URL('report.json', output), JSON.stringify({ ...run, captures, failures }, null, 2));
} finally {
  await stop();
  await writeFile(new URL('server.log', output), serverLog);
}
for (const failure of failures) console.error(`${failure.scope}: ${failure.error}`);
console.log(`${captures.length} screenshots; ${failures.length} failures. See .shots/report.json and .shots/contact-sheet.png`);
process.exitCode = failures.length ? 1 : 0;
