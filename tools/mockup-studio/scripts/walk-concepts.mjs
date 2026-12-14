import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { join } from "node:path";

const root = process.cwd();
const browser = await chromium.launch({ channel: "chrome", headless: true });
let passes = 0;
const pass = (message) => { passes += 1; console.log(`PASS ${message}`); };
const concepts = [
  ["look-a", "concept-a-light-table.html"],
  ["look-b", "concept-b-contact-wall.html"],
  ["look-c", "concept-c-review-queue.html"],
];

for (const [id, html] of concepts) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(pathToFileURL(join(root, "examples/demo-project/runs/studio-look", id, html)).href, { waitUntil: "networkidle" });
  await page.waitForTimeout(200);
  const report = await page.evaluate(() => {
    const images = [...document.images].map((image) => ({ src: image.getAttribute("src"), loaded: image.complete && image.naturalWidth > 0 }));
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const clipped = [...document.querySelectorAll("body *")].filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && (rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1);
    }).length;
    return { images, overflow, clipped };
  });
  if (report.images.some((image) => !image.loaded)) throw new Error(`${id}: unloaded image ${JSON.stringify(report.images)}`);
  if (report.overflow > 1) throw new Error(`${id}: horizontal overflow ${report.overflow}`);
  if (errors.length) throw new Error(`${id}: console errors ${errors.join("; ")}`);
  pass(`${id}: images loaded, no overflow, ${report.clipped} element(s) extend past the viewport`);
  await page.close();
}

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:4517/#/mockup/studio-look/look-a", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".mockup-switcher");
await page.waitForSelector(".raster-media img");
const switcher = await page.locator(".mockup-switcher").innerText();
if (!switcher.includes("1 of 3")) throw new Error(`unexpected switcher: ${switcher}`);
await page.screenshot({ path: ".shots/studio-look-a.png" });
pass("studio mockup page presents studio-look concept A with a 1 of 3 switcher");
await browser.close();
console.log(`\nConcept walk passed: ${passes} checks.`);