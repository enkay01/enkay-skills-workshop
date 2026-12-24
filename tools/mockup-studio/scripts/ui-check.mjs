import { existsSync } from "node:fs";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:4517";
const demoRoot = process.env.MOCKUP_DEMO_ROOT ?? "examples/demo-project";

async function makeBundle(assetId, generationId, options = {}) {
  const { parent = null, addresses = [], source = "lh-001" } = options;
  const dir = join(demoRoot, "runs", assetId, generationId);
  await mkdir(dir, { recursive: true });
  const src = join(demoRoot, "runs", "lighthouse", source);
  await copyFile(join(src, "lighthouse.png"), join(dir, "out.png"));
  await copyFile(join(src, "thumb.png"), join(dir, "thumb.png"));
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify(
      {
        schema: "mockup/run@1",
        assetId,
        assetType: "image",
        generationId,
        parentGeneration: parent,
        addresses,
        prompt: "ui check fixture",
        model: "test",
        parameters: {},
        createdAt: "2026-12-14T17:00:00Z",
        notes: "temporary bundle for the ui check",
        files: [
          { path: "out.png", role: "primary", mediaType: "image/png", width: 1024, height: 768 },
          { path: "thumb.png", role: "preview", mediaType: "image/png", width: 320, height: 240 },
        ],
      },
      null,
      2,
    ),
  );
  return dir;
}

async function api(path, init) {
  const response = await fetch(`${url}${path}`, init);
  if (!response.ok) throw new Error(`${init?.method ?? "GET"} ${path} failed: ${response.status}`);
  return response.json();
}

async function waitForApi(check, timeout = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await check();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("Timed out waiting for the server state");
}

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

const assetId = "ui-check-annot";
const a1 = await makeBundle(assetId, "a-001", { source: "lh-001" });
const a2 = await makeBundle(assetId, "a-002", { parent: "a-001", source: "lh-002" });
const deletedDir = await makeBundle(assetId, "a-003", { parent: "a-002", source: "lh-003" });

try {
  await waitForApi(async () => {
    const assets = await api("/api/assets");
    const found = assets.find((item) => item.assetId === assetId);
    return found && found.generations.length >= 3 ? found : undefined;
  });

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector(".workspace");
  assert((await page.locator(".asset-switch").count()) === 1, "expected the asset switcher in the header");
  await page.locator(".asset-switch").click();
  await page.waitForSelector(".asset-menu");
  const menuCount = await page.locator(".asset-menu-item").count();
  assert(menuCount >= 4, `expected demo assets in the switcher, got ${menuCount}`);
  await page.locator(".asset-overview").click();
  await page.waitForSelector(".contact-sheet");
  pass("asset switcher and project overview are reachable from the header");

  await page.goto(`${url}/#/asset/${assetId}/a-002`, { waitUntil: "networkidle" });
  await page.waitForSelector(".raster-media");
  assert((await page.locator(".stage-title").innerText()) === "a-002", "did not land on the fixture generation");
  const fileTabs = await page.locator(".file-tab").allInnerTexts();
  assert(!fileTabs.some((tab) => tab.includes("thumb")), "preview files leaked into the file tabs");
  pass("preview files are hidden from the file tabs");

  // 1. Click drops a numbered pin and opens the inline composer.
  const overlay = page.locator(".viewer-host .ann-layer").first();
  const box = await overlay.boundingBox();
  assert(box, "annotation overlay not found");
  await page.mouse.click(box.x + box.width * 0.35, box.y + box.height * 0.4);
  await page.waitForSelector(".composer");
  assert((await page.locator(".ann-pin-draft").count()) === 1, "click did not create a pin draft");
  await page.getByLabel("Annotation note").fill("The sun is too high.");
  await page.keyboard.press("Meta+Enter");
  await page.waitForSelector(".annotation-card");
  await page.waitForSelector(".annotation-thumb img");
  pass("click drops a numbered pin, Cmd+Enter saves and the crop renders");

  // 2. Drag creates a region, the draft stays visible while composing.
  const overlay2 = page.locator(".viewer-host .ann-layer").first();
  const box2 = await overlay2.boundingBox();
  await page.mouse.move(box2.x + box2.width * 0.55, box2.y + box2.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box2.x + box2.width * 0.78, box2.y + box2.height * 0.72, { steps: 10 });
  await page.mouse.up();
  await page.waitForSelector(".composer");
  assert((await page.locator(".ann-draft.persisted").count()) === 1, "draft rectangle disappeared after mouse release");
  await page.locator(".composer .pill-blocker").click();
  await page.getByLabel("Annotation note").fill("Beam collides with the sun.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll(".annotation-card").length >= 2);
  pass("drag draws a region, the draft persists and the composer saves");

  // 3. Region box can be resized and the geometry persists.
  const regionBox = page.locator(".viewer-host .ann-box").first();
  await regionBox.click();
  await page.waitForSelector(".ann-handle.handle-se");
  const beforeBox = await regionBox.boundingBox();
  const handle = await page.locator(".ann-handle.handle-se").boundingBox();
  await page.mouse.move(handle.x + 5, handle.y + 5);
  await page.mouse.down();
  await page.mouse.move(handle.x + 35, handle.y + 24, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const afterBox = await regionBox.boundingBox();
  assert(afterBox.width > beforeBox.width + 10, "resize handle did not change the box width");
  const review = await waitForApi(async () => {
    const reviews = await api("/api/reviews");
    return reviews.find((item) => item.assetId === assetId);
  });
  const regionAnnotation = review.annotations.find((item) => item.kind === "issue" && item.severity === "blocker");
  assert(regionAnnotation && regionAnnotation.anchor.rect.w > 0.25, "resized geometry was not saved");
  pass("region boxes resize by handles and persist their geometry");

  // 4. Whole-asset general note saves.
  const noteBox = page.getByLabel("General note for the whole asset");
  await noteBox.fill("Overall feels cramped; try a wider crop.");
  await page.locator(".review-head h2").click();
  await page.waitForSelector(".saved-hint");
  const reviewWithNote = await api(`/api/reviews/${review.id}`);
  assert(reviewWithNote.generalNote === "Overall feels cramped; try a wider crop.", "general note did not save");
  assert((await page.locator(".annotation-card").count()) === 2, "expected two compact comment rows");
  pass("general note saves without drawing a box");

  // 5. Compare with parent: side-by-side synced zoom, curtain, onion, readable diff.
  await page.getByRole("button", { name: "Compare with parent" }).click();
  await page.waitForSelector(".compare-side");
  assert((await page.locator(".compare-pane").count()) === 2, "expected two compare panes");
  const paneTops = await page.locator(".compare-pane").evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
  assert(Math.abs(paneTops[0] - paneTops[1]) < 2, "side-by-side panes are not on one row");
  const paneMedia = page.locator(".compare-pane .raster-media");
  const paneBox = await page.locator(".compare-pane .raster-box").first().boundingBox();
  await page.mouse.move(paneBox.x + paneBox.width * 0.5, paneBox.y + paneBox.height * 0.5);
  await page.keyboard.down("Meta");
  await page.mouse.wheel(0, -240);
  await page.keyboard.up("Meta");
  await page.waitForTimeout(250);
  const transforms = await paneMedia.evaluateAll((nodes) => nodes.map((node) => node.style.transform));
  assert(transforms[0] !== "translate(0px, 0px) scale(1)" && transforms[0] === transforms[1], `compare zoom not synced: ${transforms.join(" / ")}`);
  await page.getByRole("button", { name: "Curtain" }).click();
  await page.waitForSelector(".compare-stack");
  assert((await page.locator(".curtain-line").count()) === 1, "curtain divider missing");
  await page.getByRole("button", { name: "Onion" }).click();
  await page.waitForSelector(".compare-layer-wrap");
  await page.getByRole("button", { name: "Diff" }).click();
  await page.waitForSelector(".diff-stack canvas");
  await page.waitForFunction(() => /pixels? differ/.test(document.querySelector(".diff-view .tool-note")?.textContent ?? ""));
  await page.getByRole("button", { name: "Close compare" }).click();
  await page.waitForSelector(".compare-side", { state: "detached" });
  pass("compare with parent offers synced side-by-side, curtain, onion and a readable diff");

  // 6. A revision claiming the annotation surfaces the verification bar.
  const pinAnnotation = review.annotations.find((item) => item.anchor.kind === "2d" && item.anchor.pin);
  assert(pinAnnotation, "expected the pin annotation");
  await rm(deletedDir, { recursive: true, force: true });
  await makeBundle(assetId, "a-003", { parent: "a-002", source: "lh-003", addresses: [pinAnnotation.id] });
  await waitForApi(async () => {
    const assets = await api("/api/assets");
    const found = assets.find((item) => item.assetId === assetId);
    return found?.generations.find((item) => item.generationId === "a-003" && item.addresses.includes(pinAnnotation.id));
  });
  await page.goto(`${url}/#/asset/${assetId}/a-003`, { waitUntil: "networkidle" });
  await page.waitForSelector(".verify-bar");
  assert((await page.locator(".verify-bar").innerText()).includes("1/1"), "verify bar did not show the addressed item");
  await page.keyboard.press("a");
  await page.waitForSelector(".verify-bar", { state: "detached" });
  const accepted = await waitForApi(async () => {
    const next = await api(`/api/reviews/${review.id}`);
    const item = next.annotations.find((entry) => entry.id === pinAnnotation.id);
    return item?.status === "accepted" ? next : undefined;
  });
  assert(accepted.annotations.find((item) => item.id === pinAnnotation.id).addressedByGeneration === "a-003", "accept did not record the addressed generation");
  pass("addressed items surface a verification bar and accept with A");

  // 7. One send action writes the packet and briefs.
  await page.getByRole("button", { name: "Send to agent" }).click();
  await page.waitForSelector(".submit-dialog");
  const prompt = await page.locator(".prompt-short").innerText();
  assert(prompt.includes("Packet:") && prompt.includes("Brief:"), "short prompt is missing packet or brief pointers");
  assert((prompt.match(/\n/g) ?? []).length <= 2, "short prompt should be three compact lines");
  assert((await page.locator(".brief-item").count()) >= 1, "submit dialog did not list the briefs");
  assert((await page.getByRole("button", { name: "Copy short prompt" }).count()) === 1, "missing copy short prompt");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  pass("Send to agent writes the packet and all briefs with a copyable short prompt");

  // 8. Delete lives in the generation menu, not on the filmstrip thumbnail.
  assert((await page.locator(".frame-delete").count()) === 0, "delete buttons are still sitting on thumbnails");
  await page.getByRole("button", { name: "Generation actions" }).click();
  await page.waitForSelector(".context-menu");
  await page.getByRole("menuitem", { name: "Delete generation…" }).click();
  await page.waitForSelector(".dialog");
  assert((await page.locator(".dialog").innerText()).includes("Delete a-003?"), "delete dialog does not name the generation");
  await page.locator(".dialog-actions button.primary").click();
  await page.waitForSelector(".dialog", { state: "detached" });
  await waitForApi(async () => (!existsSync(deletedDir) ? true : undefined));
  pass("delete is tucked into the generation menu and removes the bundle");

  // 9. UI mockups capture the real DOM element and a crop.
  await page.goto(`${url}/#/asset/landing-mock/ui-001`, { waitUntil: "networkidle" });
  await page.waitForSelector(".ui-stage iframe");
  await page.waitForTimeout(1000);
  const stage = await page.locator(".ui-stage iframe").boundingBox();
  await page.mouse.move(stage.x + stage.width * 0.5, stage.y + stage.height * 0.3);
  await page.waitForTimeout(150);
  assert((await page.locator(".ui-hint code").count()) === 1, "hovering the iframe did not highlight a DOM element");
  await page.mouse.click(stage.x + stage.width * 0.5, stage.y + stage.height * 0.3);
  await page.waitForSelector(".composer");
  const domContext = await page.locator(".composer-context").innerText();
  assert(domContext.length > 0, "DOM picker did not show a selector in the composer");
  await page.getByLabel("Annotation note").fill("Make this card sticky.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForSelector(".annotation-card");
  await page.waitForTimeout(400);
  const domSelector = await page.locator(".annotation-selector code").last().innerText();
  assert(domSelector.length > 0, "DOM selector missing from the comment row");
  assert((await page.locator(".annotation-thumb img").count()) >= 1, "DOM annotation has no screenshot crop");
  const uiReview = await waitForApi(async () => {
    const reviews = await api("/api/reviews");
    const found = reviews.find((item) => item.assetId === "landing-mock");
    return found?.annotations.some((item) => item.anchor.kind === "dom") ? found : undefined;
  });
  assert(uiReview.annotations.some((item) => item.anchor.kind === "dom" && item.anchor.selector), "DOM anchor was not stored");
  pass("UI viewer picks real DOM elements with selector metadata and a crop");

  // 10. 3D pins stay on the mesh while orbiting and Show restores the camera.
  await page.goto(`${url}/#/asset/orbit-cube/cube-001`, { waitUntil: "networkidle" });
  await page.waitForSelector(".model-viewer canvas");
  await page.waitForTimeout(800);
  const canvas = await page.locator(".model-viewer canvas").boundingBox();
  await page.mouse.click(canvas.x + canvas.width * 0.5, canvas.y + canvas.height * 0.5);
  await page.waitForSelector(".composer");
  await page.getByLabel("Annotation note").fill("Cube center pin.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForSelector(".model-pin");
  const pin = page.locator(".model-pin").last();
  const pinBefore = await pin.boundingBox();
  await page.mouse.move(canvas.x + canvas.width * 0.2, canvas.y + canvas.height * 0.75);
  await page.mouse.down();
  await page.mouse.move(canvas.x + canvas.width * 0.55, canvas.y + canvas.height * 0.6, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  const pinOrbit = await pin.boundingBox();
  assert(Math.hypot(pinOrbit.x - pinBefore.x, pinOrbit.y - pinBefore.y) > 8, "3D pin did not move with the orbited mesh");
  await page.getByRole("button", { name: /^Show annotation / }).last().click();
  await page.waitForTimeout(1400);
  const pinRestored = await pin.boundingBox();
  assert(Math.hypot(pinRestored.x - pinBefore.x, pinRestored.y - pinBefore.y) < 5, "Show did not animate the camera back to the anchor");
  pass("3D pins project from world positions and Show restores the camera");

  // 11. Focus shortcut hides the sidebars.
  await page.keyboard.press("f");
  await page.waitForTimeout(150);
  assert((await page.locator(".review-panel").count()) === 0 && (await page.locator(".filmstrip").count()) === 0, "F did not hide the sidebars");
  await page.keyboard.press("f");
  await page.waitForSelector(".review-panel");
  pass("F toggles focus mode without a separate solo page");

  // 12. Responsive layout does not overflow.
  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(desktopOverflow <= 1, `desktop horizontal overflow: ${desktopOverflow}px`);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}/#/asset/lighthouse/lh-003`, { waitUntil: "networkidle" });
  await page.waitForSelector(".raster-media");
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(mobileOverflow <= 1, `mobile horizontal overflow: ${mobileOverflow}px`);
  pass("no horizontal overflow at 1440px or 390px");

  if (errors.length) {
    console.log("Console errors:");
    for (const error of errors) console.log(`  ${error}`);
  }
  assert(errors.length === 0, `console errors: ${errors.join("; ")}`);
  console.log(`\nUI check passed: ${passes} checks.`);
} finally {
  await browser.close();
  await rm(join(demoRoot, "runs", assetId), { recursive: true, force: true });
  void a1;
  void a2;
}
