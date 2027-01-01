import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import net from "node:net";
import path from "node:path";
import { directoryLevels } from "../lib/directory-levels.ts";
import { storeActions } from "./store-landing.mjs";
import { androidDownloadUrl, iosDownloadUrl, primaryDownloadUrl } from "../lib/download.ts";

const repoRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const nextBin = path.join(repoRoot, "node_modules", "next", "dist", "bin", "next");
const host = "127.0.0.1";
const homeSource = await readFile(path.join(repoRoot, "app", "page.tsx"), "utf8");

function textContent(markup) {
  return markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function checkTour(tour) {
  // A loop is decorative. The adjacent caption must still describe this
  // particular screen, even when scripting or automatic playback is off.
  const scenes = [
    ["found", /finds an 800m in 1:56 and a 1600m in 4:22/],
    ["goals", /Talk to Riley is the main action.*Type instead.*voice welcome/],
    ["team", /asks what you want.*coach.*answer.*trains together/],
    ["profile", /Review your profile.*800m result.*3\.8 GPA.*biology.*Midwest.*D3.*highlights biology/],
    ["picks", /reveals five schools.*reason.*Cedarveil.*800m.*Juniper Ferry.*biology.*Windrove.*Midwest/],
    ["shortlist", /estimated freshman ranges.*outdoor 800m time of 1:56.00/],
    ["pace", /five schools to two.*Journey.*Cedarveil.*81.*Juniper Ferry.*78/, "saved"],
    ["fit", /800m time and GPA.*season and source.*Coach Alex Lake/],
    ["email", /write to Coach Lake.*biology.*review.*hasn’t been sent/],
    ["journey", /Cedarveil.*Your move.*Journey.*Review your first email/],
    ["visit", /visit prep.*team, costs and classes.*pin.*overlapping practice/],
  ];
  const chapters = tour.match(/<div\b[^>]* data-chapter="[^"]*"[^>]*>/g) || [];
  const shots = tour.match(/<figure\b[^>]* data-shot="\d+"[^>]*>[\s\S]*?<\/figure>/g) || [];
  const descriptions = new Set();
  assert.equal(chapters.length, scenes.length);
  assert.equal(shots.length, scenes.length);
  assert.equal((tour.match(/<video\b/g) || []).length, scenes.length);
  assert.doesNotMatch(tour, /<source\b|<iframe\b|<form\b|<textarea\b|<input\b|class="rt-|data-preview-controls/);
  assert.doesNotMatch(tour, / data-(?:inactive|enhanced)=| (?:hidden|inert)=/, "all tour posters must be available before hydration");

  for (const [index, [id, description, clip = id]] of scenes.entries()) {
    const shot = shots[index];
    assert(chapters[index].includes(` data-chapter="${index}"`) && chapters[index].includes(` id="${id}"`), id);
    assert.match(shot, new RegExp(`^<figure\\b[^>]* data-shot="${index}"`), id);
    const start = tour.indexOf(chapters[index]);
    const end = chapters[index + 1] ? tour.indexOf(chapters[index + 1]) : tour.length;
    assert(tour.slice(start, end).includes(shot), `${id} poster must follow its own copy`);

    const video = shot.match(/<video\b[^>]*>/i)?.[0];
    assert(video, `${id} must render a video`);
    for (const attr of [
      'data-recording=""', `data-src="/recordings/${clip}.mp4"`, `poster="/recordings/${clip}.webp"`,
      'width="736"', 'height="1600"', 'preload="none"', 'aria-hidden="true"',
    ]) assert(video.includes(" " + attr), `${id} is missing ${attr}`);
    assert.equal(video.includes(' loading="lazy"'), index !== 0, "only load later posters lazily");
    for (const flag of ["muted", "loop", "playsInline", "disablePictureInPicture"]) {
      assert.match(video, new RegExp(`\\s${flag}=""`, "i"), id);
    }
    assert.doesNotMatch(video, /\s(?:src|autoplay|controls)\b/i, `${id} must wait for visibility and motion consent`);

    assert.equal((shot.match(/<figcaption\b/g) || []).length, 1, id);
    const caption = shot.match(/<figcaption class="sr-only">([^<]+)<\/figcaption>/);
    assert(caption, id + " needs a screen-reader description in the server HTML");
    assert(!descriptions.has(caption[1]), id + " repeats another screen’s description");
    descriptions.add(caption[1]);
    assert.match(caption[1], description, id);
    assert.match(shot, /<\/figcaption>\s*<\/figure>$/, "place the caption last in the figure");
    const buttons = shot.match(/<button\b[^>]*>/g) || [];
    assert.equal(buttons.length, 1, id);
    assert.match(buttons[0], / type="button"/);
    assert.match(buttons[0], / data-motion=""/);
    assert.match(buttons[0], / aria-label="Pause videos"/);
  }
}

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

  // Only the rendered document counts. A serialized client prop is not a
  // visible link, a usable poster, or an accessible disclosure.
  const markup = html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").replaceAll("<!-- -->", "");
  const nav = markup.match(/<nav\b[^>]*data-home-nav="true"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  const tour = markup.match(/<section\b[^>]*data-home-hero="true"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert(nav, "server HTML is missing the primary navigation marker");
  assert(tour, "server HTML is missing the homepage hero marker");
  assert.match(nav, /^<nav\b[^>]*aria-label="Primary navigation"/);
  assert.match(tour, /^<section\b[^>]* id="app"/);
  assert.match(tour, /^<section\b[^>]*aria-labelledby="race-headline"/);
  assert.match(tour, /<h1 id="race-headline">/);
  const start = tour.match(/<a\b[^>]*href="#goals"[^>]*>[\s\S]*?<\/a>/)?.[0];
  assert(start && textContent(start) === "Take the app tour", "make the start of the app tour clear");
  const proof = tour.indexOf('data-home-product-proof="true"');
  assert(proof > tour.indexOf('data-home-value-proposition="true"') && proof > 0, "product proof must follow the hero copy");
  const first = tour.slice(0, proof);
  assert.doesNotMatch(textContent(tour), /\b(?:sample|fictional|preview|app recording|coming soon|in development)\b/i);
  assert.match(first, /data-home-value-proposition="true"/);
  assert.match(first, /data-funnel-source="home_hero"/);
  assert.doesNotMatch(nav + tour, /style="[^"]*opacity:\s*0/, "navigation, copy and posters must be visible before hydration");
  assert.doesNotMatch(markup, /<link\b[^>]*as="video"|<video\b[^>]*\ssrc=/i, "a poster must not trigger an eager movie request");
  checkTour(tour);
  assert.doesNotMatch(textContent(tour), /\b(?:Hugh|Fielding|he|his|him)\b/i, "tell the story from the visitor’s perspective");
  const asides = [...tour.matchAll(/<details class="oc-detail"[^>]*><summary><span class="oc-prompt">([^<]+)<\/span>[\s\S]*?<\/details>/g)];
  assert.deepEqual(asides.map(m => m[1]), [
    "Meet Riley", "Change a detail", "How we match", "Why is one out of range?",
    "How does OneScore work?", "Check the source", "Read the draft", "Find schools by division",
  ]);
  for (const [, label] of asides) assert(label.trim().length > 0);
  assert.match(asides[0][0], /Type instead/);
  assert.match(asides[0][0], /D1, D2, D3, NAIA or JUCO/);
  assert.match(asides[2][0], /Why <em>Juniper Ferry\?<\/em>/);
  assert.match(asides[2][0], /Riley picked it for biology.*800m.*estimated first-year range/);
  assert.match(textContent(tour), /In the app, tap 1:55–2:11 to see the season and source/);
  assert.doesNotMatch(tour, /offers? biology|comes from Cedarveil’s \d{4} outdoor results/);
  assert.match(asides[2][0], /href="\/how-it-works#comparisons"[^>]*data-read="how-it-works"/);
  assert.match(asides[7][0], /href="\/explore"/);
  assert.doesNotMatch(first, /D3 track|Division III teams/i);
  assert.match(textContent(asides[7][0]), /reporting track or cross country in 2024–25/);
  assert.match(asides[7][0], /Compare teams, majors and costs/);
  assert.match(asides[7][0], /Scores and ranges vary by team and event/);
  for (const { code, schools } of directoryLevels) {
    assert(asides[7][0].includes(`href="/explore#division=${code}"`), code);
    assert(asides[7][0].includes(`<strong>${code}</strong><span>${schools}</span>`), code);
  }
  // The two answers use one school each, with the same axis and range
  // endpoints as the native comparison. Readable even before hydration.
  for (const [index, school, fast, slow, result] of [
    [2, "Juniper Ferry", "1:52", "2:07", "Your 1:56 is in range."],
    [3, "Foxmere", "1:48", "1:55", "Your 1:56 is one second outside. A 1:55 would be in range."],
  ]) {
    const section = asides[index][0];
    assert.equal((section.match(/data-range=/g) || []).length, 1);
    assert(section.includes('role="img" data-range="' + school + '"'));
    assert(section.includes("estimated first-year outdoor 800m range is " + fast + "–" + slow + ". " + result));
    assert(section.includes("<span>" + slow + "</span><span>" + fast + "</span>"));
    assert.doesNotMatch(section, /<dl>|<table>/, "one explanation should not repeat the list in the app");
  }
  assert.match(asides[3][0], /1:56 stays on your profile/);
  assert.match(asides[3][0], /data-read="comparison"/);
  assert.match(asides[3][0], /Try a time.*compare a 1:55 at Foxmere/);
  assert.match(textContent(tour), /1:56 is in the estimated first-year range at four of the five schools/);
  assert.match(asides[4][0], /<em>81<\/em>.*Cedarveil.*800m.*3\.8 GPA.*3\.77/);
  assert.match(asides[4][0], /Unknown team need.*OneScore estimates fit.*can’t predict an offer/);
  const points = [...asides[4][0].matchAll(/<dd>(\d+)<small>\/(\d+)<\/small><\/dd>/g)];
  assert.deepEqual(points.map(([, score, max]) => [Number(score), Number(max)]), [[26, 40], [30, 30], [5, 10], [20, 20]]);
  assert.equal(points.reduce((sum, [, n]) => sum + Number(n), 0), 81);
  assert.match(textContent(asides[6][0]), /2027 800m \| 1:56 Hi Coach Lake, I ran 1:56 in the 800 and want to study biology\. How often do your 800 runners train together\?/);

  const storeLinks = storeActions(markup, "/");
  const primary = storeLinks.get("home_hero");
  const alternate = storeLinks.get("home_hero_alternate");
  if (primaryDownloadUrl !== "/download") {
    assert.equal(primary, new URL(primaryDownloadUrl).href, "configured hero must link to the configured store");
  }
  const actions = markup.match(/<a\b[^>]*data-funnel-source="home_[^>]*>[\s\S]*?<\/a>/g) || [];
  assert.deepEqual(actions.map(a => a.match(/data-funnel-source="([^"]+)"/)[1]), [
    "home_nav", "home_hero", ...(alternate ? ["home_hero_alternate"] : []), "home_final_cta",
  ]);
  for (const action of actions) assert.match(action, /data-funnel-event="download_click"/);
  if (primary) {
    for (const source of ["home_nav", "home_final_cta"]) {
      assert.equal(storeLinks.get(source), alternate ? "/download" : primary, source + " sends users to the wrong platform");
    }
    const platform = url => new URL(url).hostname === "play.google.com" ? "Android" : "iPhone";
    const other = platform(primary) === "Android" ? iosDownloadUrl : androidDownloadUrl;
    assert.equal(alternate, other ? new URL(other).href : undefined, "secondary platform must match the configured URL");
    if (alternate) {
      assert.notEqual(platform(primary), platform(alternate));
      assert.match(markup, /iPhone and Android beta\./);
      assert.equal(textContent(actions[1]), "Get for " + platform(primary));
      assert.equal(textContent(actions[2]), "Get for " + platform(alternate));
    } else {
      assert(markup.includes(platform(primary) + " beta."));
      assert.equal(textContent(actions[1]), "Get the app");
    }
    assert.doesNotMatch(markup, /iPhone app in development|Request Beta Access|Request an invite/);
  } else {
    assert.equal(storeLinks.size, 0);
    assert.doesNotMatch(first, /\boc-device\b/, "the invite path has no download platform label");
    assert.doesNotMatch(textContent(first), /\b(?:iPhone|iOS|beta|availability varies|limited access|access is limited)\b/i);
    assert.doesNotMatch(textContent(markup), /request a beta invite|spots are limited|beta is free during development/i);
    assert.equal(primaryDownloadUrl, "/download");
    for (const action of actions) {
      assert.match(action, / href="\/download"/);
      assert.equal(textContent(action), "Request an invite");
    }
    assert.match(first, /href="\/download"/);
  }

  const copy = textContent(markup);
  for (const requiredText of [
    "Skip to main content",
    "Hey athlete, I found your races.",
    "Tell me a little bit about yourself.",
    "D1, D2, D3, NAIA or JUCO?",
    "Your AI recruiting coach",
    "Your first five schools.",
    "Keep two schools.",
    "Write to Coach Lake.",
    "Will biology lab overlap practice?",
    "Your 1:56 stays on your profile.",
    "Find colleges",
    "Meet Riley",
    "Your commitment",
    "“Coach, I’m in.”",
    "Only approved accounts can email coaches through Outlook.",
    "You approve each email. Test accounts send only to a test inbox.",
  ]) assert(copy.includes(requiredText), `server HTML is missing: ${requiredText}`);

  const details = markup.replace(tour, "").match(/<details\b[^>]*>[\s\S]*?<\/details>/g) || [];
  // Optional reading must be real, server-rendered content. A menu click
  // has exactly one destination in this page and one usable fallback.
  assert.equal(details.length, 11);
  const byTopic = new Map();
  for (const note of [...asides.map(m => m[0]), ...details]) {
    const key = note.match(/\bdata-reader="([^"]+)"/)?.[1];
    assert(key && !byTopic.has(key), "missing or duplicate reader topic");
    assert(note.includes('id="read-' + key + '"'), key + " needs an addressable section");
    assert.match(note, /<button\b[^>]*data-return="".*Back to the tour/);
    byTopic.set(key, note);
  }
  for (const link of markup.matchAll(/<a\b[^>]*\bdata-read="([^"]+)"[^>]*>/g)) {
    assert(byTopic.has(link[1]) && link[0].includes(' href="'), "broken reader link " + link[1]);
  }
  const access = byTopic.get("access");
  assert.match(access, /<summary>Who can (?:request an invite|join)\?.*at least 13.*13–17.*permission from a parent or guardian/);
  if (access.includes("data-tour-invite=")) {
    const box = access.match(/<input\b[^>]*id="tour-invite-eligibility"[^>]*>/)?.[0];
    assert.match(box, /type="checkbox"/);
    assert.doesNotMatch(box, /\schecked\b/);
    assert.match(access, /<label for="tour-invite-eligibility">.*permission from a parent or guardian.*<\/label>/);
    assert.match(access, /<a\b[^>]*id="tour-email-invite"[^>]*href="mailto:[^"]+"[^>]*>Open email draft/);
  }
  assert.match(access, /href="\/download"/);
  assert.match(byTopic.get("parents"), /<summary>What should parents know\?.*13–17.*permission.*approves each email.*href="\/parents"/);
  assert.match(byTopic.get("privacy"), /<summary>What can OneCommit see\?.*Outlook.*whole mailbox.*OpenAI can receive.*emails with coaches/);
  assert.match(byTopic.get("privacy"), /href="\/parents#outlook-access"/);
  assert.match(byTopic.get("faq"), /href="\/faq"/);
  assert.match(nav, /data-read="matching"/);
  assert.match(markup, /<a\b[^>]*href="#main-content"[^>]*>/, "server HTML is missing the skip link");
  assert.match(markup, /<main\b[^>]*id="main-content"[^>]*tabindex="-1"/i, "missing focusable main landmark");
  assert.match(nav, /<button\b[^>]*aria-controls="mobile-navigation"/);
  const mobileNavigationStart = nav.indexOf('id="mobile-navigation"');
  assert(mobileNavigationStart >= 0, "server HTML is missing the mobile navigation target");
  const desktop = nav.slice(0, mobileNavigationStart);
  const mobile = nav.slice(mobileNavigationStart);
  for (const href of ["/riley", "/#read-matching", "/how-it-works", "/explore", "/parents"]) {
    assert(desktop.includes(`href="${href}"`), `desktop navigation is missing ${href}`);
  }
  for (const href of ["/explore", "/#read-matching", "/how-it-works", "/riley", "/guides", "/pricing", "/parents", "/coaches", "/schools", "/athletic-programs", "/about", "/support"]) {
    assert(mobile.includes(`href="${href}"`), `mobile navigation is missing ${href}`);
  }
  const noScript = html.match(/<noscript>\s*<style>[\s\S]*?#onecommit-home[\s\S]*?<\/style>\s*<\/noscript>/)?.[0];
  assert(noScript, "render no-script styles in the document");
  assert(
    noScript.includes('[data-mobile-menu-toggle="true"]'),
    "no-JavaScript fallback does not hide the inert menu toggle",
  );
  assert(
    noScript.includes("#onecommit-home #mobile-navigation"),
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
    /\[data-home-hero="true"\]\s+\[data-chapter="0"\]\s*\{\s*padding-top:\s*9\.5rem !important;/,
    "no-JavaScript mobile hero must clear the fixed navigation rail",
  );

  assert.match(noJavaScriptMobileCss, /\[data-mobile-navigation-links="true"\] a\s*\{[^}]*min-height:\s*44px;/);
  assert.match(noScript, /animation:\s*none !important;[\s\S]*transition:\s*none !important;/);

  const mainStart = markup.indexOf('<main id="main-content"');
  const mainEnd = markup.indexOf("</main>", mainStart);
  const footerStart = markup.indexOf("<footer", mainStart);
  assert(mainStart >= 0 && mainEnd > mainStart, "server HTML has an invalid main landmark");
  assert(footerStart > mainEnd, "global footer must follow, not be nested inside, the main landmark");
  assert.doesNotMatch(
    html,
    /The first self-service recruiting copilot/i,
    "homepage footer must not publish an unsupported market superlative",
  );

  const [tourSource, player, css] = await Promise.all([
    readFile(path.join(repoRoot, "components", "product-tour.tsx"), "utf8"),
    readFile(path.join(repoRoot, "components", "recordings.ts"), "utf8"),
    readFile(path.join(repoRoot, "app", "race.css"), "utf8"),
  ]);
  assert.doesNotMatch(tourSource + player, /repeat:\s*Infinity|setInterval\(|autoPlay\b/);
  assert.doesNotMatch(tourSource + player, /fetch\(|<form|mailto:|https?:|localStorage|sessionStorage|track\(|<textarea|contentEditable|sendBeacon|document\.cookie/i);
  // Continuous frames are only scheduled during a finite chapter transition.
  assert.match(player, /if \(t < 1\) flight = requestAnimationFrame\(tick\)/);
  assert.match(player, /cancelAnimationFrame\(flight\)/);
  assert.match(player, /'pointerdown', 'touchstart', 'wheel', 'keydown', 'hashchange'/);
  assert.match(player, /!document.hidden && !motion.matches/);
  assert.match(player, /requestAnimationFrame\(measure\)/);
  assert.match(player, /cancelAnimationFrame\(frame\)/);
  assert.match(player, /prefers-reduced-motion: reduce/);
  assert.match(player, /connection\?\.saveData/);
  assert.match(player, /new IntersectionObserver\(/);
  assert.match(player, /!document\.hidden && !stopped\(\)/);
  assert.match(player, /removeAttribute\(['"]src['"]\)\s*clip\.load\(\)/, "restore the poster when play is refused");
  assert.match(css, /\.oc-motion\s*\{[^}]*display:\s*none;/, "hide inert buttons until enhancement");
  assert.match(css, /#app\[data-enhanced\] \.oc-motion\s*\{[^}]*display:\s*flex;/);
  assert.doesNotMatch(html, /Coach Morgan|Coach Chris|\/preview\/|Hold to practice|Practice reply|Try a goal|Avery|\/film\/|data-preview-controls/i);

  for (const selector of [
    '#onecommit-home [style*="opacity:0"]',
    '#onecommit-home [style*="opacity: 0"]',
  ]) {
    assert(noScript.includes(selector), `server HTML is missing no-JavaScript fallback ${selector}`);
  }
  console.log(`homepage SSR smoke ok: ${html.length} bytes on ${url}`);
} finally {
  await stopServer(server);
}
