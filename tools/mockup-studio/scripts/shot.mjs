import { chromium } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:4517";
const out = process.argv[3] ?? ".shots/desktop.png";
const width = Number(process.argv[4] ?? 1440);
const height = Number(process.argv[5] ?? 900);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
page.on("pageerror", (error) => errors.push(String(error)));
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await page.screenshot({ path: out, fullPage: false });
console.log(JSON.stringify({ saved: out, width, height, errors }, null, 2));
await browser.close();