import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import net from "node:net";
import path from "node:path";
import { requireConfiguredAbout, storeActions } from "./store-landing.mjs";
import { betaEmailHref, downloadOptions, hasConfiguredDownloadUrl, primaryDownloadUrl } from "../lib/download.ts";

const repoRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const nextBin = path.join(repoRoot, "node_modules", "next", "dist", "bin", "next");
const host = "127.0.0.1";

const [footerSource, headerSource, homeNavSource, tokensSource, downloadSource, supportSource, aboutSource, notFoundSource, pricingSource, faqSource] = await Promise.all([
  readFile(path.join(repoRoot, "components", "footer-section.tsx"), "utf8"),
  readFile(path.join(repoRoot, "components", "public-header.tsx"), "utf8"),
  readFile(path.join(repoRoot, "components", "home", "site-nav.tsx"), "utf8"),
  readFile(path.join(repoRoot, "components", "home", "tokens.ts"), "utf8"),
  readFile(path.join(repoRoot, "app", "download", "page.tsx"), "utf8"),
  readFile(path.join(repoRoot, "app", "support", "page.tsx"), "utf8"),
  readFile(path.join(repoRoot, "app", "about", "page.tsx"), "utf8"),
  readFile(path.join(repoRoot, "app", "not-found.tsx"), "utf8"),
  readFile(path.join(repoRoot, "app", "pricing", "page.tsx"), "utf8"),
  readFile(path.join(repoRoot, "app", "faq", "page.tsx"), "utf8"),
]);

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

function tagCount(html, tag) {
  return (html.match(new RegExp(`<${tag}\\b`, "gi")) || []).length;
}

function tagAttribute(tag, attribute) {
  return tag.match(new RegExp(`\\s${attribute}="([^"]*)"`, "i"))?.[1]?.replaceAll("&amp;", "&") || "";
}

function mainHtml(html) {
  const match = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i);
  assert(match, "page must contain a complete main landmark");
  return match[0];
}

function mainAnchors(html) {
  return mainHtml(html).match(/<a\b[^>]*>/gi) || [];
}

function assertMinimumTarget(anchor, token, message) {
  const classes = tagAttribute(anchor, "class").split(/\s+/);
  assert(classes.includes(token), message);
}

const footerLinks = [
  "/#app", "/explore", "/riley", "/guides", "/how-it-works", "/pricing", "/faq", "/about", "/support",
  "/privacy", "/terms", "/delete-account", "/parents", "/coaches", "/schools", "/athletic-programs",
];

function checkNavigation(route, raw, html) {
  const sections = {
    "/download": "OneCommit resources",
    "/about": "Help and policies",
    "/faq": "FAQ topics",
  };
  const labels = (html.match(/<nav\b[^>]*>/gi) || []).map(tag => tagAttribute(tag, "aria-label"));
  const expected = ["Primary navigation"];
  if (sections[route]) expected.push(sections[route]);
  assert.deepEqual(labels, expected, `${route} navigation landmarks`);
  const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/i)[0];
  assert.match(nav, /<button\b[^>]*aria-controls="route-mobile-navigation"/);
  const [desktop, mobile] = nav.split('id="route-mobile-navigation"');
  assert(mobile, `${route} needs a server-rendered mobile menu`);
  for (const href of ["/riley", "/how-it-works", "/explore", "/parents"]) {
    assert(desktop.includes(`href="${href}"`), `${route} desktop navigation is missing ${href}`);
  }
  for (const href of ["/explore", "/how-it-works", "/riley", "/guides", "/pricing", "/parents", "/coaches", "/schools", "/athletic-programs", "/about", "/support"]) {
    assert(mobile.includes(`href="${href}"`), `${route} mobile navigation is missing ${href}`);
  }
  const styles = (raw.match(/<noscript>[\s\S]*?<\/noscript>/g) || []).find(block => block.includes("#onecommit-route"));
  assert(styles, `${route} needs no-script navigation styles`);
  assert.match(styles, /\[data-mobile-menu-toggle="true"\]\s*\{[^}]*display:\s*none !important;/);
  assert.match(styles, /\[data-mobile-navigation="true"\]\s*\{[^}]*display:\s*block !important;/);
  assert.match(styles, /\[data-mobile-navigation-links="true"\]\s*\{[^}]*flex-direction:\s*row !important;[^}]*overflow-x:\s*auto !important;/);
  assert.match(styles, /\[data-mobile-navigation-links="true"\] a\s*\{[^}]*min-height:\s*44px;/);

  const actions = nav.match(/<a\b[^>]*data-funnel-event="download_click"[^>]*>[\s\S]*?<\/a>/g) || [];
  assert.equal(actions.length, 1, `${route} needs one header access action`);
  assertMinimumTarget(actions[0], "min-h-11", `${route} header access target must be 44px`);
  const source = (route === "/this-page-does-not-exist" ? "not_found" : route.slice(1).replaceAll("-", "_")) + "_header";
  assert.equal(tagAttribute(actions[0], "data-funnel-source"), source);
  const links = storeActions(html, route);
  if (hasConfiguredDownloadUrl) {
    assert.equal(links.get(source), downloadOptions.alternate ? "/download" : new URL(primaryDownloadUrl).href);
    assert.doesNotMatch(actions[0], /Request an invite/);
  } else {
    assert.equal(links.size, 0, `${route} must not advertise an unconfigured store`);
    assert.equal(tagAttribute(actions[0], "href"), route === "/download" ? "#request-access" : "/download");
    assert.match(actions[0], />Request an invite<\/a>/);
  }
  const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/i)?.[0];
  assert(footer, `${route} needs a complete footer`);
  for (const href of footerLinks) {
    assert(footer.includes(`href="${href}"`), `${route} footer is missing ${href}`);
  }
  assert.doesNotMatch(html, /href="\/#features"/);
}

for (const href of footerLinks) {
  assert(footerSource.includes(`href="${href}"`), `footer ${href} link must work away from the homepage`);
}
assert.match(footerSource, /href="\/about"[^>]*>About<\/Link>/, "footer must make the About route discoverable");
assert.doesNotMatch(footerSource, /x\.com\/onecommit|instagram\.com\/onecommit/i, "footer must not publish unverified social accounts");
assert.doesNotMatch(footerSource, /initial=["{]|whileInView|opacity:\s*0/, "footer must be visible without JavaScript or scrolling");
assert.match(
  footerSource,
  /const footerLinkClass\s*=\s*"[^"\n]*\bmin-h-11\b[^"\n]*"/,
  "every shared footer navigation link must inherit a 44px minimum target",
);
assert.match(
  footerSource,
  /aria-label="OneCommit home"[\s\S]{0,320}?className="[^"\n]*\bmin-h-11\b/,
  "footer home link must retain a 44px minimum target",
);
assert.match(
  footerSource,
  /eventSource="footer_email_primary"[\s\S]{0,320}?className="[^"\n]*\bmin-h-11\b/,
  "footer support email must retain a 44px minimum target",
);
for (const label of ["Product", "Company", "Helping an athlete"]) {
  assert.match(
    footerSource,
    new RegExp(`text-xs[^"\\n]*text-white\\/60">${label}<`),
    `footer ${label} label must retain the verified AA contrast class`,
  );
}
assert.match(
  footerSource,
  /text-center text-xs text-white\/60[^>]*>[\s\S]*©/,
  "footer copyright must retain the verified AA contrast class",
);
assert.match(headerSource, /Skip to main content/, "shared header must include a skip link");
assert.match(
  headerSource,
  /href="#main-content"\s+className="[^"\n]*\bmin-h-11\b[^"\n]*"/,
  "shared skip link must retain a 44px minimum target when focused",
);
assert.match(headerSource, /aria-label="Primary navigation"/, "shared header must name its navigation landmark");
assert.match(
  headerSource,
  /const secondaryLinkClass\s*=\s*"[^"\n]*\bmin-h-11\b[^"\n]*"/,
  "every shared header text link must inherit a 44px minimum target",
);
assert.match(
  headerSource,
  /aria-label="OneCommit home"[\s\S]{0,320}?className="[^"\n]*\bmin-h-11\b/,
  "header home link must retain a 44px minimum target",
);
assert.match(
  headerSource,
  /fallbackLabel="Request an invite"[\s\S]{0,320}?className="[^"\n]*\bmin-h-11\b/,
  "header access action must retain a 44px minimum target",
);
// The homepage runs its own nav, so the same target-size rule has to be asserted
// against it or the primary conversion control sits outside the rule.
// site-nav writes its classes as a template literal, so this cannot require the
// double-quoted className="..." form the public-header assertions above use.
assert.match(
  homeNavSource,
  /aria-label="OneCommit home"[\s\S]{0,320}?\bmin-h-11\b/,
  "home nav home link must retain a 44px minimum target",
);
assert.match(
  homeNavSource,
  /fallbackLabel="Request an invite"[\s\S]{0,400}?\bmin-h-11\b/,
  "home nav access action must retain a 44px minimum target",
);
for (const [name, source] of [
  ["download", downloadSource],
  ["support", supportSource],
  ["about", aboutSource],
  ["not-found", notFoundSource],
  ["pricing", pricingSource],
  ["faq", faqSource],
]) {
  assert.match(source, /<PublicHeader\b/, `${name} must use the shared public header`);
  assert.match(source, /<FooterSection\b/, `${name} must use the shared footer`);
  assert.doesNotMatch(
    source,
    /text-white\/(?:[0-5]\d?)\b/,
    `${name} must not use sub-AA low-emphasis white text on the verified dark shell`,
  );
}
for (const fragment of [
  "Why we built OneCommit",
  "You choose the schools",
  "No score can promise admission, a roster spot or a reply.",
  "You approve each email",
  "The beta has limited room.",
  "Outlook/Microsoft 365 is currently the only inbox option offered in the beta app. Gmail is not currently available.",
  "There’s no public download yet.",
  "Tap Get the app to download it.",
  'eventSource="about_contact"',
]) {
  assert.ok(aboutSource.includes(fragment), `about route is missing trust boundary: ${fragment}`);
}
assert.match(aboutSource, /title:\s*"About"/, "about route must avoid duplicating the site name in title metadata");
assert.doesNotMatch(aboutSource, /customer|testimonial|guaranteed placement|free forever|\$\s*\d/i, "about route must not invent traction, outcomes, or pricing");
const providerBoundary = /Outlook\/Microsoft 365 is currently the only inbox option offered in the beta app\. Gmail is not currently available\./;
assert.match(downloadSource, providerBoundary, "download must disclose the exact current inbox boundary");
assert.match(supportSource, providerBoundary, "support must disclose the exact current inbox boundary");
assert.match(downloadSource, /platformLinks\.map\(\(\{ source, platform, href \}\)[\s\S]*?href=\{href\}[\s\S]*?analyticsSource=\{source\}[\s\S]*?storeLabel\(platform, href\)/, "download must render each additional store with its own label and link");
assert.match(downloadSource, /item\.href !== primaryDownloadUrl/, "download must not repeat the primary action");
// These three controls build from components/home/tokens.ts instead of spelling the
// classes inline, so the rule follows the recipe: each control must use the shared
// pill, and the shared pill must carry the 44px floor.
assert.match(
  tokensSource,
  /const pillBase[\s\S]{0,400}?\bmin-h-11\b/,
  "the shared pill recipe must keep a 44px minimum target",
);
assert.match(
  downloadSource,
  /eventSource="download_page_fallback_email"[\s\S]{0,420}?\bpillPrimary\b/,
  "download fallback action must use the shared primary pill",
);
assert.match(
  downloadSource,
  /analyticsSource="download_page_primary"[\s\S]{0,420}?\bpillPrimary\b/,
  "download primary action must use the shared primary pill",
);
assert.match(
  downloadSource,
  /platformLinks\.map[\s\S]{0,220}?analyticsSource=\{source\}[\s\S]{0,420}?className="[^"]*\bmin-h-11\b/,
  "every platform action must retain a 44px target",
);
assert.match(
  supportSource,
  /const inlineLinkClass\s*=\s*"[^"]*\bmin-h-6\b/,
  "every support inline link must inherit a 24px target",
);
assert.match(
  supportSource,
  /eventSource="support_contact"[\s\S]{0,420}?className="[^"]*\bmin-h-11\b/,
  "support primary contact action must retain a 44px target",
);
for (const href of ['href="/"', 'href="/support"']) {
  assert.match(notFoundSource, new RegExp(`${href}[\\s\\S]{0,420}?className="[^"]*\\bmin-h-11\\b`), `not-found recovery ${href} must retain a 44px target`);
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
  const origin = `http://${host}:${port}`;
  let readyResponse;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode !== null) {
      throw new Error(`Next server exited before public-shell smoke test:\n${serverOutput}`);
    }
    try {
      readyResponse = await fetch(`${origin}/download`, { cache: "no-store" });
      if (readyResponse.ok) break;
    } catch {
      // The production server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert(readyResponse?.ok, `public shell did not become ready:\n${serverOutput}`);

  // Catch drift between the public build and release smoke before dispatch.
  // The local preview cannot verify the live apex or an external app listing.
  execFileSync(process.execPath, [
    "scripts/smoke-production.mjs",
    `--base=${origin}`,
    "--canonical-origin=https://www.onecommit.us",
    "--skip-apex",
    "--skip-download",
  ], { cwd: repoRoot, stdio: "inherit" });

  const routeCases = [
    { route: "/download", status: 200, response: readyResponse },
    { route: "/support", status: 200 },
    { route: "/about", status: 200 },
    { route: "/pricing", status: 200 },
    { route: "/faq", status: 200 },
    { route: "/privacy", status: 200 },
    { route: "/delete-account", status: 200 },
    { route: "/terms", status: 200 },
    { route: "/this-page-does-not-exist", status: 404 },
  ];

  for (const routeCase of routeCases) {
    const { route, status } = routeCase;
    const response = routeCase.response || await fetch(`${origin}${route}`, { cache: "no-store" });
    assert.equal(response.status, status, `${route} must return ${status}`);
    const raw = await response.text();
    const html = raw.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").replaceAll("<!-- -->", "");

    assert.equal(tagCount(html, "h1"), 1, `${route} must have one h1`);
    assert.equal(tagCount(html, "main"), 1, `${route} must have one main landmark`);
    checkNavigation(route, raw, html);
    assert.equal(tagCount(html, "footer"), 1, `${route} must have one footer landmark`);
    assert.match(html, /<a[^>]*href="#main-content"[^>]*>[^<]*Skip to main content/, `${route} must render a skip link`);
    assert.match(html, /<nav[^>]*aria-label="Primary navigation"/, `${route} must render the shared primary navigation`);
    assert.match(
      html,
      /<main[^>]*id="main-content"[^>]*tabindex="-1"|<main[^>]*tabindex="-1"[^>]*id="main-content"/,
      `${route} must expose a programmatically focusable skip-link target`,
    );

    const mainStart = html.indexOf('<main id="main-content"');
    const mainEnd = html.indexOf("</main>", mainStart);
    const footerStart = html.indexOf("<footer", mainStart);
    assert(mainStart >= 0 && mainEnd > mainStart, `${route} has an invalid main landmark`);
    assert(footerStart > mainEnd, `${route} footer must follow, not be nested in, main`);

    assert.doesNotMatch(html, /x\.com\/onecommit|instagram\.com\/onecommit/i, `${route} must not expose unverified social links`);

    if (route === "/download") {
      for (const anchor of mainAnchors(html)) {
        assertMinimumTarget(anchor, "min-h-11", "/download main actions must each be at least 44px tall");
      }
      assert.match(html, providerBoundary, "/download must render the current inbox boundary");
      const content = mainHtml(html);
      assert.match(content, /approve each email yourself/);
      assert.match(content, /access to your whole mailbox/);
      assert.match(content, /13 to 17.*parent or guardian/);
      if (hasConfiguredDownloadUrl) {
        const links = storeActions(html, route);
        assert.equal(links.get("download_page_primary"), new URL(primaryDownloadUrl).href);
        assert.doesNotMatch(content, /no public download yet|id="request-access"|id="invite-eligibility"/);
      } else {
        assert.match(content, /There’s no public download yet/, "/download must render the no-link disclosure in the default build");
        assert.match(content, /id="request-access"[^>]*role="group"[^>]*aria-label="Request beta access"/);
        const eligibility = content.match(/<input\b[^>]*id="invite-eligibility"[^>]*>/)?.[0];
        assert(eligibility, "the email fallback requires eligibility confirmation");
        assert.match(eligibility, /type="checkbox"/);
        assert.doesNotMatch(eligibility, /\schecked\b/);
        assert.match(content, /<label\b[^>]*for="invite-eligibility"[^>]*>I’m 18 or older, or I’m 13 to 17 and a parent or guardian/);
        assert.match(content, /id="email-invite"[^>]*\bhidden\b[^>]*peer-checked:block/);
        const mail = mainAnchors(html).filter(a => tagAttribute(a, "data-funnel-source") === "download_page_fallback_email");
        assert.equal(mail.length, 1);
        assert.equal(tagAttribute(mail[0], "href"), betaEmailHref);
      }
    }

    if (route === "/support") {
      const anchors = mainAnchors(html);
      assert(anchors.length >= 6, "/support must retain every recovery and policy link");
      for (const anchor of anchors) {
        const classes = tagAttribute(anchor, "class").split(/\s+/);
        assert(
          classes.includes("min-h-11") || classes.includes("min-h-6"),
          "/support links must each retain their 44px primary or 24px inline target",
        );
      }
      assert.match(html, providerBoundary, "/support must render the current inbox boundary");
    }

    if (route === "/about") {
      assert.match(html, /<title>About \| OneCommit<\/title>/, "/about must render nonduplicated title metadata");
      assert.match(html, /<link[^>]*rel="canonical"[^>]*href="https:\/\/www\.onecommit\.us\/about"/, "/about must render its canonical URL");
      assert.match(mainHtml(html), /Why we built OneCommit[\s\S]*track and cross country athletes find college teams/);
      assert.match(mainHtml(html), /No score can promise admission, a roster spot or a reply\./);
      assert.match(mainHtml(html), /You approve each email/);
      assert.match(html, /The beta has limited room/, "/about must render current beta status");
      assert.match(html, providerBoundary, "/about must render the current inbox boundary");
      if (hasConfiguredDownloadUrl) {
        requireConfiguredAbout(mainHtml(html));
        assert.match(mainHtml(html), /It may not be offered on every phone or in every country\./);
        assert.equal(storeActions(html, route).get("about_hero"), downloadOptions.alternate ? "/download" : new URL(primaryDownloadUrl).href);
      } else {
        assert.match(html, /There’s no public download yet\./, "/about must render the no-link boundary in the default build");
        assert.doesNotMatch(html, /Tap Get the app to download it/, "/about must not render configured-link copy in the default build");
        assert.match(mainHtml(html), /<a\b(?=[^>]*href="\/download")(?=[^>]*data-funnel-source="about_hero")[^>]*>Request an invite<\/a>/);
      }

      const accountabilityAnchors = mainAnchors(html).filter((anchor) =>
        ["mailto:admin@onecommit.us", "/support", "/privacy", "/terms"].includes(tagAttribute(anchor, "href")),
      );
      assert.equal(accountabilityAnchors.length, 4, "/about must expose contact, support, privacy, and terms paths");
      for (const anchor of accountabilityAnchors) {
        assertMinimumTarget(anchor, "min-h-11", "/about accountability links must each be at least 44px tall");
      }
    }

    if (route === "/faq") {
      const content = mainHtml(html);
      const answers = content.match(/<details\b[^>]*>[\s\S]*?<\/details>/g) || [];
      assert.equal(answers.length, 23, "keep the complete FAQ available without scripts");
      for (const answer of answers) {
        assert.match(answer, /<summary\b[^>]*min-h-14[^>]*>[^<]+\?[\s\S]*?<\/summary>[\s\S]*?<(?:ol|p)\b/);
      }
      for (const section of ["start", "coaches", "riley", "inbox"]) {
        assert(content.includes(`href="#${section}"`));
        assert.match(content, new RegExp(`<section[^>]*id="${section}"[^>]*tabindex="-1"`));
      }
      assert.match(content, /Outlook\/Microsoft 365 is currently the only inbox option/);
      assert.match(content, /href="\/parents#outlook-access"/);
      assert.match(content, /href="\/delete-account"/);
      assert.match(content, /<ol\b[^>]*>[\s\S]+?<li\b/);
    }

    if (route === "/delete-account") {
      assert.match(mainHtml(html), /go to Settings and choose <strong>Delete account<\/strong>/);
      assert.match(mainHtml(html), /href="mailto:privacy@onecommit.us/);
      assert.match(mainHtml(html), /href="\/privacy"/);
      assert.match(mainHtml(html), /A few limited records can remain/);
      assert.doesNotMatch(mainHtml(html), /within 3 months|Recruiting Pass/i);
    }
    if (route === "/pricing") {
      assert.match(html, /<title>Pricing \| OneCommit<\/title>/, "/pricing must render nonduplicated title metadata");
      assert.match(html, /<link[^>]*rel="canonical"[^>]*href="https:\/\/www\.onecommit\.us\/pricing"/, "/pricing must render its canonical URL");
      assert.doesNotMatch(html, /<meta[^>]*name="robots"[^>]*content="noindex"/, "/pricing must be indexable, not the 404");
      const plans = html.match(/<section aria-labelledby="plans-heading"[\s\S]*?<\/section>/)?.[0] || "";
      assert(plans.includes("Free during the beta") && plans.includes("There is no paid plan"), "/pricing must say the beta is free before hydration");
      assert.doesNotMatch(plans, /style="[^"]*opacity:\s*0/, "/pricing answer must be visible before hydration");
      assert.doesNotMatch(mainHtml(html), /\$\s*\d|monthly subscription|Plan details coming soon|Recruiting Pass/i);
      assert.match(mainHtml(html), /before anything can be billed/);
      assert.match(mainHtml(html), /Coach email access is limited/);
      assert.match(html, providerBoundary, "/pricing must render the current inbox boundary");
      const anchors = mainAnchors(html);
      assert(anchors.length >= 4, "/pricing must keep its access, how-it-works, contact, and policy links");
      for (const anchor of anchors) {
        const classes = tagAttribute(anchor, "class").split(/\s+/);
        assert(
          classes.includes("min-h-11") || classes.includes("min-h-6"),
          "/pricing links must each retain their 44px primary or 24px inline target",
        );
      }
    }

    if (status === 404) {
      assert.match(html, /<meta[^>]*name="robots"[^>]*content="noindex"/, "404 must remain noindex");
      const recoveryAnchors = mainAnchors(html);
      assert.equal(recoveryAnchors.length, 2, "404 must expose exactly two recovery actions");
      assert.deepEqual(
        recoveryAnchors.map((anchor) => tagAttribute(anchor, "href")).sort(),
        ["/", "/support"],
        "404 recovery actions must lead home and to support",
      );
      for (const anchor of recoveryAnchors) {
        assertMinimumTarget(anchor, "min-h-11", "404 recovery actions must each be at least 44px tall");
      }
    }
  }

  console.log("public-shell smoke ok: " + routeCases.length + " utility and recovery routes share visible accessible landmarks");
} finally {
  await stopServer(server);
}
