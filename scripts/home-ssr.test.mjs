import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import net from "node:net";
import path from "node:path";

const repoRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const nextBin = path.join(repoRoot, "node_modules", "next", "dist", "bin", "next");
const host = "127.0.0.1";
const homeSource = await readFile(path.join(repoRoot, "app", "page.tsx"), "utf8");

async function reservePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, host, resolve);
  });
  const address = probe.address();
  assert(address && typeof address === "object", "failed to reserve a local port");
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

async function stopServer(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "exit");
  child.kill("SIGTERM");
  const stopped = await Promise.race([
    exited.then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 5_000)),
  ]);
  if (!stopped && child.exitCode === null && child.signalCode === null) {
    child.kill("SIGKILL");
    await once(child, "exit");
  }
}

const port = await reservePort();
const server = spawn(
  process.execPath,
  [nextBin, "start", "--hostname", host, "--port", String(port)],
  {
    cwd: repoRoot,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);

let serverOutput = "";
const capture = (chunk) => {
  serverOutput = `${serverOutput}${chunk}`.slice(-20_000);
};
server.stdout.on("data", capture);
server.stderr.on("data", capture);

try {
  const url = `http://${host}:${port}/`;
  let response;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode !== null) {
      throw new Error(`Next server exited before smoke test:\n${serverOutput}`);
    }
    try {
      response = await fetch(url, { cache: "no-store" });
      if (response.ok) break;
    } catch {
      // The production server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  assert(response?.ok, `homepage did not become ready:\n${serverOutput}`);
  const html = await response.text();

  const navTag = html.match(/<nav[^>]*data-home-nav="true"[^>]*>/)?.[0];
  const heroTag = html.match(/<section[^>]*data-home-hero="true"[^>]*>/)?.[0];
  const proofTag = html.match(/<div[^>]*data-home-product-proof="true"[^>]*>/)?.[0];
  assert(navTag, "server HTML is missing the primary navigation marker");
  assert(heroTag, "server HTML is missing the homepage hero marker");
  assert(proofTag, "server HTML is missing the first product-proof marker");
  assert.doesNotMatch(navTag, /opacity:\s*0/, "primary navigation is hidden in server HTML");
  assert.doesNotMatch(heroTag, /opacity:\s*0/, "homepage hero is hidden in server HTML");
  assert.doesNotMatch(proofTag, /opacity:\s*0/, "product proof is hidden in server HTML");

  const heroStart = html.indexOf('data-home-hero="true"');
  const proofStart = html.indexOf('data-home-product-proof="true"', heroStart);
  assert(heroStart >= 0 && proofStart > heroStart, "product proof must follow the hero copy");
  const aboveFoldHtml = html.slice(heroStart, html.indexOf("</main>", heroStart));
  const exampleStart = aboveFoldHtml.indexOf('id="try-riley"');
  const beforeStart = aboveFoldHtml.indexOf('id="try-a-time"');
  const afterStart = aboveFoldHtml.indexOf('id="after-meet"');
  const coachStart = aboveFoldHtml.indexOf('aria-label="Avery’s sample plan"');
  assert(exampleStart > 0 && beforeStart > exampleStart && afterStart > beforeStart && coachStart > afterStart,
    "Avery’s school list, previous best, new result and next coach request must appear in that order");
  const race = aboveFoldHtml.slice(beforeStart, afterStart);
  assert(race.includes("Before the meet") && race.includes("2:16.40") && race.includes('href="#after-meet"'));
  const result = aboveFoldHtml.slice(afterStart, coachStart);
  for (const text of ["After the meet", "2:14.07", "Hickory College", "2:15.80", "0.60 s outside", "1.73 s inside"]) {
    assert(result.includes(text), 'Missing sample 800 m evidence before the plan: ' + text);
  }
  const lead = aboveFoldHtml.slice(0, exampleStart);
  assert.match(lead, /<a[^>]*href="\/explore#try-riley"[^>]*>Build my list/, "the first action opens the preference editor");
  assert.doesNotMatch(lead, /data-funnel-source="home_hero"/, "let families try Riley before asking for access");
  const example = aboveFoldHtml.slice(exampleStart, beforeStart);
  // A visitor without speech support still needs to know whose words these
  // are, what Riley is sorting on, and how to try their own request.
  const sample = example.replaceAll("<!-- -->", "");
  assert(sample.includes("<blockquote>“I run the women’s outdoor 800. I want D3, biology and warm winters. I’m from Chicago.”</blockquote>"),
    "the sample athlete's request must be readable before voice playback");
  assert.match(sample, /<a[^>]*href="\/explore#try-riley"[^>]*>Try your own/, "open the editor from the sample");
  for (const item of ['class="rt-speaker">Sample athlete', "Put home first", "Warm winters first", 'class="rt-school"', 'href="#after-meet"', 'data-funnel-source="home_hero"']) {
    assert(example.includes(item), `Missing school example or next step: ${item}`);
  }
  const coach = aboveFoldHtml.slice(coachStart, aboveFoldHtml.indexOf("</section>", coachStart));
  for (const sample of ["Riley’s sample plan", "800 m · 2:14.07", "Review Avery’s draft", "Avery’s indoor 800", "Check the date and official result.", 'href="#sample-draft"']) {
    assert(coach.includes(sample), `Missing after-meet sample: ${sample}`);
  }
  assert.doesNotMatch(
    aboveFoldHtml,
    /style="[^"]*opacity:\s*0/,
    "above-the-fold copy or product proof is hidden before hydration",
  );

  for (const requiredText of [
    "Skip to main content",
    "Your college list,",
    "in your words.",
    "After the meet",
    "North River College",
    "Check the draft already in progress",
    "Try replies",
    "Could you send your latest 800m time by Friday and your race video?",
    "Avery’s saved draft",
    "Unsent",
    "Deadline unclear",
    "Check which Friday the coach meant and whether it applies to the video too.",
    "Which Friday did you mean?",
    "Is the video due then too?",
    "Pine Harbor College",
    "Lake Cedar College",
    "No messages sent.",
    "2:14.07",
    "Riley, your AI recruiting coach",
    "Nothing sends until you review and approve it.",
    "Fictional athlete, team and messages.",
    "No email leaves this example.",
    "Avery Callahan",
    "Laurel Bend College",
    "2:16.40",
    "Request Beta Access",
    "OneScore by school",
  ]) {
    assert(html.includes(requiredText), `server HTML is missing: ${requiredText}`);
  }

  for (const href of ["/coaches", "/schools", "/athletic-programs"]) {
    assert(html.includes(`href="${href}"`), `server HTML is missing navigation link ${href}`);
  }
  assert.match(html, /<a[^>]*href="#main-content"[^>]*>/, "server HTML is missing the skip link");
  assert.match(html, /<main[^>]*id="main-content"[^>]*>/, "server HTML is missing its main landmark");

  const mobileNavigationStart = html.indexOf('id="mobile-navigation"');
  assert(mobileNavigationStart >= 0, "server HTML is missing the mobile navigation target");
  const mobileNavigationHtml = html.slice(mobileNavigationStart, heroStart);
  for (const href of ["/coaches", "/schools", "/athletic-programs"]) {
    assert(
      mobileNavigationHtml.includes(`href="${href}"`),
      `server mobile navigation is missing ${href}`,
    );
  }
  assert(
    html.includes('[data-mobile-menu-toggle="true"]'),
    "no-JavaScript fallback does not hide the inert menu toggle",
  );
  assert(
    html.includes("#onecommit-home #mobile-navigation"),
    "no-JavaScript fallback does not reveal the mobile route links",
  );

  const noJavaScriptMobileCssStart = homeSource.indexOf("@media (max-width: 899px)");
  const noJavaScriptMobileCssEnd = homeSource.indexOf("`}</style>", noJavaScriptMobileCssStart);
  assert(
    noJavaScriptMobileCssStart >= 0 && noJavaScriptMobileCssEnd > noJavaScriptMobileCssStart,
    "homepage source is missing its mobile no-JavaScript CSS block",
  );
  const noJavaScriptMobileCss = homeSource.slice(
    noJavaScriptMobileCssStart,
    noJavaScriptMobileCssEnd,
  );
  assert.match(
    noJavaScriptMobileCss,
    /\[data-mobile-menu-toggle="true"\]\s*\{\s*display:\s*none !important;/,
    "no-JavaScript mobile CSS must hide the inert toggle",
  );
  assert.match(
    noJavaScriptMobileCss,
    /#onecommit-home #mobile-navigation\s*\{[\s\S]*?display:\s*block !important;/,
    "no-JavaScript mobile CSS must reveal the route rail",
  );
  assert.match(
    noJavaScriptMobileCss,
    /\[data-mobile-navigation-links="true"\]\s*\{[\s\S]*?flex-direction:\s*row !important;[\s\S]*?overflow-x:\s*auto !important;/,
    "no-JavaScript mobile links must use a compact horizontal rail",
  );
  assert.match(
    noJavaScriptMobileCss,
    /\[data-home-hero="true"\]\s*\{\s*padding-top:\s*9\.5rem !important;/,
    "no-JavaScript mobile hero must clear the fixed navigation rail",
  );

  const mainStart = html.indexOf('<main id="main-content"');
  const mainEnd = html.indexOf("</main>", mainStart);
  const footerStart = html.indexOf("<footer", mainStart);
  assert(mainStart >= 0 && mainEnd > mainStart, "server HTML has an invalid main landmark");
  assert(footerStart > mainEnd, "global footer must follow, not be nested inside, the main landmark");
  assert.doesNotMatch(
    html,
    /The first self-service recruiting copilot/i,
    "homepage footer must not publish an unsupported market superlative",
  );

  const previewSource = await readFile(path.join(repoRoot, "components", "home", "agent-loop.tsx"), "utf8");
  const coachSource = await readFile(path.join(repoRoot, "components", "home", "after-meet.tsx"), "utf8")
    + await readFile(path.join(repoRoot, "components", "home", "practice-reply.tsx"), "utf8")
    + await readFile(path.join(repoRoot, "components", "home", "coach-examples.ts"), "utf8");
  assert.doesNotMatch(homeSource + previewSource + coachSource, /repeat:\s*Infinity|setInterval\(|autoPlay|requestAnimationFrame\(/, "the athlete example only moves when the reader asks");
  assert.doesNotMatch(previewSource + coachSource, /fetch\(|<form|mailto:|https?:|localStorage|sessionStorage|track\(/, "sample choices must stay on the page");
  assert.doesNotMatch(coachSource, /<(?:input|textarea)\b|contentEditable|sendBeacon|document\.cookie/i, "sample replies must not collect personal input");
  assert.doesNotMatch(html, /Coach Brandt|Coach Morgan|Coach Chris|\/preview\//i, "do not attribute fictional replies to coaches or serve retired preview media");
  assert.match(html, /data-preview-controls/);
  assert.match(homeSource, /\[data-preview-controls\]\s*\{ display: none !important;/);
  assert.match(html, /<details[ >]/, "FAQ answers must be available without JavaScript");

  for (const selector of [
    '#onecommit-home [style*="opacity:0"]',
    '#onecommit-home [style*="opacity: 0"]',
  ]) {
    assert(html.includes(selector), `server HTML is missing no-JavaScript fallback ${selector}`);
  }
  console.log(`homepage SSR smoke ok: ${html.length} bytes on ${url}`);
} finally {
  await stopServer(server);
}
