import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const dir = "../docs/screenshots";
await mkdir(dir, { recursive: true });
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 1050 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    page.setDefaultTimeout(7000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const click = async (l) => (mobile ? l.tap() : l.click());
    await page.goto("http://127.0.0.1:5173/");
    if (mobile) {
      await click(page.locator(".language"));
      await click(page.locator("header button[aria-pressed]"));
    }
    for (const route of [
      "",
      "analysis",
      "explain",
      "compare",
      "performance",
      "robustness",
      "about",
    ]) {
      if (route) {
        if (mobile) await click(page.locator(".hamburger"));
        await click(page.locator('nav a[href="#/' + route + '"]'));
      }
      await page.waitForLoadState("networkidle");
      await page.locator("main h1").first().waitFor();
      if (["analysis", "explain"].includes(route)) {
        await page.locator(".over img").waitFor();
        const panel = page.locator(".scope-panel");
        await click(panel.locator(".seg").last().locator("button").last());
        await click(panel.locator(".zoom button").last());
        await panel.locator(".scales input").fill("72");
        assert.equal(
          await panel.locator(".over").evaluate((e) => e.style.opacity),
          "0.72",
        );
        await click(panel.locator(".zoom button").nth(1));
        if (route === "explain") {
          await click(panel.locator(".seg").first().locator("button").last());
          await panel.locator(".wipe").fill("38");
          assert.equal(
            await panel.locator(".divider").evaluate((e) => e.style.left),
            "38%",
          );
        }
      }
      await page.evaluate(() => document.fonts.ready);
      if (!route) {
        for (const section of await page.locator("main section").all()) {
          await section.scrollIntoViewIfNeeded();
          await page.waitForTimeout(90);
        }
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(950);
      const w = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        innerWidth,
      ]);
      console.log(route || "home", w, await page.title());
      if (w[0] > w[1]) errors.push(route + " overflow");
      await page.screenshot({
        path:
          dir + "/" + (route || "home") + (mobile ? "-mobile" : "") + ".png",
        fullPage: true,
      });
      if (route === "analysis") {
        const controls = page.locator(".scope-panel .controls button");
        const download = page.waitForEvent("download");
        await click(controls.first());
        assert.match((await download).suggestedFilename(), /overlay.png$/);
        await click(controls.last());
        await page.getByRole("dialog").waitFor();
        await click(controls.last());
        await page.getByRole("dialog").waitFor({ state: "hidden" });
        for (const i of [0, 1, 2, 3]) {
          await click(page.locator(".scope-panel>.seg button").nth(i));
          await page
            .locator(".plane img")
            .first()
            .evaluate((img) => img.decode());
        }
      }
      if (route === "performance") {
        await click(page.locator("main>.seg button").last());
        await page.locator("main table").first().waitFor();
      }
    }
    await page.close();
  }
  const tablet = await browser.newPage({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  tablet.setDefaultTimeout(6000);
  await tablet.goto("http://127.0.0.1:5173/#/analysis");
  await tablet.locator(".dial").waitFor();
  for (const width of [320, 600, 720, 768, 900, 1024, 1051, 1181, 1291]) {
    await tablet.setViewportSize({ width, height: 1024 });
    await tablet.waitForTimeout(150);
    if (
      await tablet.evaluate(
        () =>
          document.documentElement.scrollWidth > innerWidth ||
          document.querySelector("header").getBoundingClientRect().right >
            innerWidth,
      )
    )
      errors.push("width " + width);
  }
  await tablet.setViewportSize({ width: 768, height: 1024 });
  const sample = await tablet.request.get(
    await tablet
      .locator(".thumbs img")
      .first()
      .evaluate((img) => img.src),
  );
  await tablet
    .locator("input[type=file]")
    .setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: await sample.body(),
    });
  await tablet.locator(".history").nth(1).waitFor();
  await tablet.locator(".history").last().tap();
  await tablet.locator(".guidance button").last().tap();
  await tablet.locator(".dial").waitFor({ state: "hidden" });
  assert.equal(await tablet.locator(".history").count(), 0);
  await tablet.close();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
