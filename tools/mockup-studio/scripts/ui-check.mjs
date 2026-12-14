import { chromium } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:4517";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
page.on("pageerror", (error) => errors.push(String(error)));

let passes = 0;
function pass(message) {
  passes += 1;
  console.log(`PASS ${message}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector(".rail-asset");
  const railCount = await page.locator(".rail-asset").count();
  assert(railCount >= 4, `expected at least four rail assets, got ${railCount}`);
  pass("asset rail lists the demo assets");

  await page.locator(".rail-asset", { hasText: "lighthouse" }).click();
  await page.waitForSelector(".workspace");
  assert((await page.locator(".rail-asset.active").innerText()).includes("lighthouse"), "the rail did not activate lighthouse");
  pass("the rail opens the lighthouse workspace");

  await page.getByRole("button", { name: "Annotate" }).click();
  await page.waitForSelector(".review-head");
  pass("one click on Annotate creates the review and enters draw mode");

  const overlay = page.locator(".viewer-host .ann-layer").first();
  const box = await overlay.boundingBox();
  assert(box, "annotation overlay not found");
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.45, { steps: 12 });
  await page.mouse.up();
  await page.waitForSelector(".draft-form");
  pass("dragging a region opens the annotation form");

  await page.getByPlaceholder("What is wrong in this region?").fill("The sky band is too cold and green.");
  await page.getByRole("button", { name: "Save annotation" }).click();
  await page.waitForSelector(".annotation-card");
  await page.waitForSelector(".annotation-crop");
  pass("annotation saved and its crop rendered");

  await page.getByRole("button", { name: "Annotate" }).click();
  const overlay2 = page.locator(".viewer-host .ann-layer").first();
  const box2 = await overlay2.boundingBox();
  assert(box2, "annotation overlay not found on the second draw");
  await page.mouse.move(box2.x + box2.width * 0.6, box2.y + box2.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(box2.x + box2.width * 0.85, box2.y + box2.height * 0.8, { steps: 10 });
  await page.mouse.up();
  await page.waitForSelector(".draft-form");
  await page.locator(".draft-form select").first().selectOption("keep");
  await page.getByPlaceholder("What is wrong in this region?").fill("The filmstrip and wide stage work. Keep them.");
  await page.getByRole("button", { name: "Save annotation" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".annotation-card").length >= 2);
  assert((await page.locator(".annotation-kind.kind-keep").count()) >= 1, "expected a Keep label");
  pass("keep annotation saved");

  await page.getByRole("button", { name: "Export packet" }).click();
  await page.waitForSelector("text=Packet written");
  pass("packet exported from the UI");

  await page.getByRole("button", { name: "Prepare next run" }).click();
  await page.waitForSelector("pre.brief");
  const brief = await page.locator("pre.brief").innerText();
  assert(brief.includes("lh-003"), "brief does not name the parent generation");
  assert(brief.includes("ann_"), "brief does not name the annotation");
  assert(brief.includes("Leave every unannotated region unchanged"), "brief lacks the unchanged-regions rule");
  assert(brief.includes("What to keep"), "brief lacks the keep section");
  pass("next brief names the generation, the annotation and the unchanged-regions rule");

  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await page.locator(".filmstrip .frame").nth(0).click();
  await page.locator(".filmstrip .frame").nth(1).click();
  await page.getByRole("button", { name: /Open 2/ }).click();
  await page.waitForSelector(".compare-pane");
  assert((await page.locator(".compare-pane").count()) === 2, "expected two compare panes");
  await page.getByRole("button", { name: "Show diff" }).click();
  await page.waitForSelector(".image-diff canvas");
  await page.screenshot({ path: ".shots/compare.png" });
  pass("compare and pixel diff open for two generations");
  await page.locator(".compare-bar").getByRole("button", { name: "Close" }).click();
  await page.waitForSelector(".compare-view", { state: "detached" });

  await page.screenshot({ path: ".shots/workspace-desktop.png" });

  await page.locator(".rail-asset", { hasText: "orbit-cube" }).click();
  await page.waitForSelector(".model-viewer canvas");
  await page.waitForTimeout(1200);
  pass("3D viewer mounts a canvas");
  await page.screenshot({ path: ".shots/model-desktop.png" });

  await page.locator(".rail-asset", { hasText: "check-icon" }).click();
  await page.waitForSelector(".icon-frame img");
  assert((await page.locator(".icon-frame img").count()) === 5, "expected five icon sizes");
  pass("icon viewer renders five sizes");

  await page.locator(".rail-asset", { hasText: "landing-mock" }).click();
  await page.waitForSelector(".ui-stage iframe");
  await page.screenshot({ path: ".shots/workspace-ui.png" });
  pass("UI viewer renders the HTML mockup in an iframe");

  await page.goto(`${url}/#/solo/lighthouse/lh-001`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".solo-switcher");
  await page.getByRole("button", { name: "Next generation" }).click();
  await page.waitForFunction(() => location.hash.includes("lh-002"));
  pass("solo page switcher moves to the next generation");
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => location.hash.includes("lh-003"));
  pass("arrow keys switch generations on the solo page");

  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(desktopOverflow <= 1, `desktop horizontal overflow: ${desktopOverflow}px`);
  pass("no horizontal overflow at 1440px");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector(".rail-asset");
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(mobileOverflow <= 1, `mobile horizontal overflow: ${mobileOverflow}px`);
  pass("no horizontal overflow at 390px");

  await page.locator(".rail-asset", { hasText: "lighthouse" }).click();
  await page.waitForSelector(".workspace");
  await page.waitForTimeout(400);
  await page.screenshot({ path: ".shots/workspace-mobile.png" });
  const mobileWorkspaceOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(mobileWorkspaceOverflow <= 1, `mobile workspace horizontal overflow: ${mobileWorkspaceOverflow}px`);
  pass("no horizontal overflow in the mobile workspace");

  if (errors.length) {
    console.log("Console errors:");
    for (const error of errors) console.log(`  ${error}`);
  }
  console.log(`\nUI check passed: ${passes} checks.`);
} finally {
  await browser.close();
}