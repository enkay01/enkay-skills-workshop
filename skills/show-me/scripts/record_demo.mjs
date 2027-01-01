#!/usr/bin/env node
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function printHelp() {
  console.log(`Usage: record_demo.mjs --url <http-url> --out <file.mp4> [options]

Record a short live browser demo (WebGL/3D/UI) to an H.264 .mp4 file.

Required:
  --url <url>             Target URL to record
  --out <path.mp4>        Output MP4 path (parent dirs created automatically)

Options:
  --start "<cmd>"         Start a dev server in a detached process group and stop it on exit
  --server-timeout <ms>   Max wait for --url HTTP 200 (default: 25000)
  --ready "<js-expr>"     Wait until page.evaluate(expr) returns truthy before driving
  --width <px>            Viewport width (default: 1280)
  --height <px>           Viewport height (default: 720)
  --duration <sec>        Wait duration when no --actions/--script given (default: 6)
  --actions <file.json>   JSON file containing action steps
  --actions-json '<json>' Inline JSON array of action steps
  --script <drive.mjs>    ES module exporting default async function(page, { sleep })
  --crf <n>               libx264 quality factor (default: 20)
  --ffmpeg <path>         Explicit ffmpeg binary path
  --software-gl           Force SwiftShader instead of macOS ANGLE Metal WebGL
  --fail-on-error         Exit non-zero if console.error or pageerror occurs
  --help                  Show this help

Action step types:
  {"type":"wait","ms":1000}
  {"type":"click","selector":"button.play"}
  {"type":"key","code":"KeyW","ms":1200}
  {"type":"drag","from":[640,360],"to":[520,350],"steps":12}
  {"type":"eval","expr":"window.scrollTo(0, 400)"}
`);
}

function parseArgs(argv) {
  const opts = {
    width: 1280,
    height: 720,
    duration: 6,
    crf: 20,
    serverTimeout: 25000,
    softwareGl: false,
    failOnError: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--software-gl') opts.softwareGl = true;
    else if (a === '--fail-on-error') opts.failOnError = true;
    else if (a === '--url') opts.url = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--start') opts.start = argv[++i];
    else if (a === '--server-timeout') opts.serverTimeout = Number(argv[++i]);
    else if (a === '--ready') opts.ready = argv[++i];
    else if (a === '--width') opts.width = Number(argv[++i]);
    else if (a === '--height') opts.height = Number(argv[++i]);
    else if (a === '--duration') opts.duration = Number(argv[++i]);
    else if (a === '--actions') opts.actions = argv[++i];
    else if (a === '--actions-json') opts.actionsJson = argv[++i];
    else if (a === '--script') opts.script = argv[++i];
    else if (a === '--crf') opts.crf = Number(argv[++i]);
    else if (a === '--ffmpeg') opts.ffmpeg = argv[++i];
    else throw new Error(`Unknown option: ${a}`);
  }
  return opts;
}

async function loadPlaywright() {
  try {
    const req = createRequire(path.join(process.cwd(), 'package.json'));
    return req('playwright');
  } catch {
    return await import('playwright');
  }
}

function findCachedChromium() {
  const cacheBases =
    process.platform === 'darwin'
      ? [path.join(os.homedir(), 'Library/Caches/ms-playwright')]
      : process.platform === 'win32'
        ? [
            path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local'), 'ms-playwright'),
            path.join(os.homedir(), '.cache', 'ms-playwright'),
          ]
        : [path.join(os.homedir(), '.cache/ms-playwright')];

  const subPaths = [
    'chrome-headless-shell-mac-arm64/chrome-headless-shell',
    'chrome-headless-shell-mac-x64/chrome-headless-shell',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-linux/headless_shell',
    'chrome-linux/chrome',
    'chrome-headless-shell-win64/chrome-headless-shell.exe',
    'chrome-headless-shell-win64/headless_shell.exe',
    'chrome-headless-shell-win32/chrome-headless-shell.exe',
    'chrome-win64/chrome.exe',
    'chrome-win/chrome.exe',
    'chrome-win/headless_shell.exe',
  ];

  for (const base of cacheBases) {
    if (!fs.existsSync(base)) continue;
    const entries = fs
      .readdirSync(base)
      .filter((d) => d.startsWith('chromium_headless_shell-') || d.startsWith('chromium-'))
      .sort()
      .reverse();
    for (const d of entries) {
      for (const sub of subPaths) {
        const candidate = path.join(base, d, sub);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }

  if (process.platform === 'darwin') {
    const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    if (fs.existsSync(chrome)) return chrome;
  }
  if (process.platform === 'win32') {
    const roots = [
      process.env.PROGRAMFILES,
      process.env['PROGRAMFILES(X86)'],
      process.env.LOCALAPPDATA,
    ].filter(Boolean);
    for (const root of roots) {
      for (const rel of ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']) {
        const candidate = path.join(root, rel);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return undefined;
}

function findFfmpeg(explicit) {
  if (explicit) {
    if (!fs.existsSync(explicit)) throw new Error(`ffmpeg not found at ${explicit}`);
    return explicit;
  }
  try {
    const locator = process.platform === 'win32' ? 'where' : 'which';
    const found = execFileSync(locator, ['ffmpeg'], { encoding: 'utf8' }).trim().split(/\r?\n/)[0].trim();
    if (found) return found;
  } catch {
    // continue searching
  }
  for (const p of ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg']) {
    if (fs.existsSync(p)) return p;
  }
  const cacheBases =
    process.platform === 'darwin'
      ? [path.join(os.homedir(), 'Library/Caches/ms-playwright')]
      : [path.join(os.homedir(), '.cache/ms-playwright')];
  for (const cacheBase of cacheBases) {
    if (!fs.existsSync(cacheBase)) continue;
    const dirs = fs.readdirSync(cacheBase).filter((d) => d.startsWith('ffmpeg-')).sort().reverse();
    for (const d of dirs) {
      for (const name of ['ffmpeg-mac', 'ffmpeg-win64.exe', 'ffmpeg-linux']) {
        const candidate = path.join(cacheBase, d, name);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  throw new Error('ffmpeg not found. Install ffmpeg or pass --ffmpeg <path>.');
}

async function waitForServer(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until timeout
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Server did not respond with HTTP 200 at ${url} within ${timeoutMs}ms`);
}

function killServerGroup(proc) {
  if (!proc || proc.exitCode !== null) return;
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      return;
    } catch {
      // fall through to proc.kill
    }
  }
  try {
    process.kill(-proc.pid, 'SIGTERM');
  } catch {
    try {
      proc.kill('SIGTERM');
    } catch {
      // already exited
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runActions(page, actions) {
  for (const step of actions) {
    switch (step.type) {
      case 'wait':
        await sleep(step.ms ?? 500);
        break;
      case 'click':
        await page.click(step.selector);
        break;
      case 'key':
        if (step.ms && step.ms > 0) {
          await page.keyboard.down(step.code);
          await sleep(step.ms);
          await page.keyboard.up(step.code);
        } else {
          await page.keyboard.press(step.code);
        }
        break;
      case 'drag': {
        const [x0, y0] = step.from;
        const [x1, y1] = step.to;
        const steps = step.steps ?? 12;
        await page.mouse.move(x0, y0);
        await page.mouse.down();
        await page.mouse.move(x1, y1, { steps });
        await page.mouse.up();
        break;
      }
      case 'eval':
        await page.evaluate(step.expr);
        break;
      default:
        throw new Error(`Unknown action type: ${step.type}`);
    }
  }
}

function probeDurationSec(ffmpegPath, mp4Path) {
  const ffprobePath = path.join(path.dirname(ffmpegPath), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
  if (!fs.existsSync(ffprobePath)) return null;
  try {
    const out = execFileSync(
      ffprobePath,
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', mp4Path],
      { encoding: 'utf8' },
    ).trim();
    const val = Number(out);
    return Number.isFinite(val) ? Number(val.toFixed(2)) : null;
  } catch {
    return null;
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }
  if (!opts.url || !opts.out) {
    printHelp();
    process.exit(2);
  }

  const outPath = path.resolve(opts.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const ffmpegPath = findFfmpeg(opts.ffmpeg);
  const { chromium } = await loadPlaywright();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'show-me-rec-'));

  let server = null;
  let browser = null;
  let context = null;
  const errors = [];

  try {
    if (opts.start) {
      server = spawn(opts.start, {
        shell: true,
        detached: true,
        stdio: 'ignore',
        env: { ...process.env },
      });
      server.unref();
      await waitForServer(opts.url, opts.serverTimeout);
    }

    const executablePath = findCachedChromium();
    const glArgs = opts.softwareGl
      ? ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : process.platform === 'darwin'
        ? ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=metal', '--enable-unsafe-swiftshader']
        : ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];

    browser = await chromium.launch({
      headless: true,
      executablePath,
      args: glArgs,
    });

    context = await browser.newContext({
      viewport: { width: opts.width, height: opts.height },
      recordVideo: {
        dir: tempDir,
        size: { width: opts.width, height: opts.height },
      },
    });

    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.goto(opts.url, { waitUntil: 'domcontentloaded' });
    if (opts.ready) {
      await page.waitForFunction(opts.ready, { timeout: opts.serverTimeout });
    }

    if (opts.script) {
      const mod = await import(pathToFileURL(path.resolve(opts.script)).href);
      if (typeof mod.default !== 'function') {
        throw new Error(`Script ${opts.script} must export a default async function(page, { sleep })`);
      }
      await mod.default(page, { sleep });
    } else if (opts.actions || opts.actionsJson) {
      const raw = opts.actionsJson ?? fs.readFileSync(path.resolve(opts.actions), 'utf8');
      const actions = JSON.parse(raw);
      if (!Array.isArray(actions)) throw new Error('Actions must be a JSON array');
      await runActions(page, actions);
    } else {
      await sleep(opts.duration * 1000);
    }

    const video = page.video();
    if (!video) throw new Error('Playwright video handle unavailable');
    const rawWebm = await video.path();

    await context.close();
    context = null;
    await browser.close();
    browser = null;

    execFileSync(
      ffmpegPath,
      [
        '-y',
        '-i',
        rawWebm,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        '-crf',
        String(opts.crf),
        outPath,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );

    const bytes = fs.statSync(outPath).size;
    const durationSec = probeDurationSec(ffmpegPath, outPath);
    console.log(JSON.stringify({ out: outPath, bytes, durationSec, errors }, null, 2));
    process.exitCode = errors.length > 0 && opts.failOnError ? 1 : 0;
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    killServerGroup(server);
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main()
  .then(() => {
    process.exit(process.exitCode ?? 0);
  })
  .catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
