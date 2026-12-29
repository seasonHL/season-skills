#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);


let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch {
  console.error('Run npm ci --prefix scripts in the skill directory');
  process.exit(2);
}

const planPath = process.argv[2];
if (!planPath) {
  console.error('Usage: node record_demo.js recording-plan.json');
  process.exit(2);
}

const plan = JSON.parse(fs.readFileSync(path.resolve(planPath), 'utf8'));
const viewport = plan.viewport || { width: 1920, height: 1080 };
const fps = Number(plan.fps || 30);
const baseUrl = plan.baseUrl || '';
const outputPath = path.resolve(required(plan.output, 'output'));
const timelinePath = outputPath.replace(/\.mp4$/i, '.timeline.json');
if (!/\.mp4$/i.test(outputPath) || fs.existsSync(outputPath) || fs.existsSync(timelinePath))
  throw Error('Choose a new MP4 and timeline path');
if (!Number.isFinite(fps) || fps <= 0 || fps > 120) throw Error('Invalid fps');
const frameDir = path.resolve(plan.frameDir || fs.mkdtempSync(path.join(os.tmpdir(), 'browser-demo-frames-')));
const chromePath = plan.chromePath || process.env.CHROME_PATH;
const channel = plan.channel || process.env.BROWSER_CHANNEL;
if (!plan.frameDir) process.on('exit', () => fs.rmSync(frameDir, {recursive: true, force: true}));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function required(value, name) {
  if (!value) throw new Error(`recording plan is missing "${name}"`);
  return value;
}

function resolveUrl(value) {
  if (/^https?:\/\//i.test(value)) return value;
  if (baseUrl) return new URL(value, baseUrl).href;
  return pathToFileURL(path.resolve(path.dirname(planPath), value)).href;
}

if (plan.frameDir && fs.existsSync(frameDir) && fs.readdirSync(frameDir).length) throw new Error('Choose an empty frameDir or omit it for a fresh temporary directory');
fs.mkdirSync(frameDir, { recursive: true });
fs.mkdirSync(path.dirname(outputPath), { recursive: true });

const browser = await chromium.launch({
  headless: plan.headless !== false,
  ...(chromePath ? {executablePath: chromePath} : channel ? {channel} : {}),
  args: [
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    ...(plan.browserArgs || []),
  ],
});

const context = await browser.newContext({
  viewport,
  deviceScaleFactor: 1,
  colorScheme: plan.colorScheme || 'light',
  reducedMotion: 'no-preference',
});
const page = await context.newPage();
page.on('pageerror', (error) => console.error('[pageerror]', error.message));
page.on('console', (message) => {
  if (message.type() === 'error' && plan.verbose) console.error('[console]', message.text());
});

let currentCaption = {};

async function installOverlay(caption = {}) {
  currentCaption = caption;
  await page.evaluate((payload) => {
    document.getElementById('__demo_hud')?.remove();
    document.getElementById('__demo_cursor')?.remove();
    document.getElementById('__demo_ripple')?.remove();
    document.getElementById('__demo_endcard')?.remove();

    let style = document.getElementById('__demo_style');
    if (!style) {
      style = document.createElement('style');
      style.id = '__demo_style';
      document.head.appendChild(style);
    }
    style.textContent = `
      #__demo_cursor{position:fixed;left:0;top:0;width:26px;height:34px;z-index:2147483647;pointer-events:none;transform:translate3d(-120px,-120px,0);transition:transform .62s cubic-bezier(.2,.85,.25,1);filter:drop-shadow(0 4px 7px rgba(15,23,42,.25));will-change:transform}
      #__demo_cursor svg{width:26px;height:34px;display:block}
      #__demo_ripple{position:fixed;left:0;top:0;box-sizing:border-box;width:34px;height:34px;border:3px solid ${payload.accent};border-radius:50%;z-index:2147483646;pointer-events:none;opacity:0}
      #__demo_ripple.is-clicking{animation:__demoRipple .55s cubic-bezier(.15,.7,.25,1) forwards}
      @keyframes __demoRipple{0%{opacity:1;scale:.25}75%{opacity:.55}100%{opacity:0;scale:2.7}}
      #__demo_hud{position:fixed;left:42px;bottom:36px;z-index:2147483645;display:flex;align-items:center;gap:17px;min-width:530px;max-width:760px;padding:17px 22px 16px;border:1px solid rgba(255,255,255,.13);border-radius:18px;background:rgba(11,24,46,.9);box-shadow:0 18px 50px rgba(15,23,42,.28);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#fff;pointer-events:none;overflow:hidden;animation:__demoHudIn .42s ease both}
      @keyframes __demoHudIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
      #__demo_hud:before{content:"";position:absolute;inset:0 auto 0 0;width:4px;background:linear-gradient(180deg,${payload.accent},${payload.accent})}
      #__demo_hud .__demo_badge{display:grid;place-items:center;width:43px;height:43px;border-radius:12px;background:linear-gradient(145deg,${payload.accent},${payload.accent});font:700 13px/1 ui-sans-serif,system-ui;letter-spacing:.02em;flex:0 0 auto}
      #__demo_hud .__demo_copy{min-width:0;flex:1}
      #__demo_hud .__demo_kicker{display:block;color:rgba(255,255,255,.72);font:700 10px/1.2 ui-sans-serif,system-ui;letter-spacing:.16em;margin-bottom:6px;text-transform:uppercase}
      #__demo_hud .__demo_title{display:block;font:650 17px/1.35 ui-sans-serif,system-ui;letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #__demo_hud .__demo_sub{display:block;margin-top:4px;color:rgba(255,255,255,.62);font:400 12.5px/1.4 ui-sans-serif,system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #__demo_hud .__demo_progress{position:absolute;left:0;right:0;bottom:0;height:2px;background:rgba(255,255,255,.09)}
      #__demo_hud .__demo_progress span{display:block;height:100%;background:${payload.accent};transition:width .45s ease}
    `;

    const cursor = document.createElement('div');
    cursor.id = '__demo_cursor';
    cursor.innerHTML = '<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M2.2 2.2v24.1l5.8-5.8 3.7 9 4.1-1.7-3.6-8.8h8.1L2.2 2.2Z" fill="#fff" stroke="#111827" stroke-width="2.1" stroke-linejoin="round"/></svg>';
    document.body.appendChild(cursor);

    const ripple = document.createElement('div');
    ripple.id = '__demo_ripple';
    document.body.appendChild(ripple);

    const hud = document.createElement('div');
    hud.id = '__demo_hud';
    hud.innerHTML = '<span class="__demo_badge"></span><span class="__demo_copy"><span class="__demo_kicker"></span><strong class="__demo_title"></strong><span class="__demo_sub"></span></span><span class="__demo_progress"><span></span></span>';
    hud.hidden = !Object.keys(payload.caption || {}).length;
    if (!hud.hidden) document.body.appendChild(hud);

    window.__demo = {
      setCaption(payload) {
        const el = document.getElementById('__demo_hud');
        if (!el) return;
        el.querySelector('.__demo_badge').textContent = payload.badge || '';
        el.querySelector('.__demo_kicker').textContent = payload.kicker || '';
        el.querySelector('.__demo_title').textContent = payload.title || '';
        el.querySelector('.__demo_sub').textContent = payload.sub || '';
        el.querySelector('.__demo_progress span').style.width = `${payload.progress || 0}%`;
      },
      setCursor(x, y) {
        const el = document.getElementById('__demo_cursor');
        if (el) el.style.transform = `translate3d(${x}px,${y}px,0)`;
      },
      ripple(x, y) {
        const el = document.getElementById('__demo_ripple');
        if (!el) return;
        el.classList.remove('is-clicking');
        el.style.left = (x - 17) + "px";
        el.style.top = (y - 17) + "px";
        void el.offsetWidth;
        el.classList.add('is-clicking');
      },
    };
    window.__demo.setCaption(payload.caption || {});
  }, { accent: plan.accentColor || '#ff6b1a', caption });
}

function locatorFromSpec(spec) {
  let locator;
  if (spec.selector) locator = page.locator(spec.selector);
  else if (spec.role) locator = page.getByRole(spec.role, { name: spec.name, exact: spec.exact });
  else if (spec.label) locator = page.getByLabel(spec.label, { exact: spec.exact });
  else if (spec.placeholder) locator = page.getByPlaceholder(spec.placeholder, { exact: spec.exact });
  else if (spec.text) locator = page.getByText(spec.text, { exact: spec.exact });
  else throw new Error(`Unsupported locator: ${JSON.stringify(spec)}`);
  if (spec.nth != null) return locator.nth(spec.nth);
  return spec.all ? locator : locator.first();
}

async function moveTo(spec, pause = 520) {
  const locator = locatorFromSpec(spec);
  await locator.scrollIntoViewIfNeeded();
  await sleep(160);
  const box = await locator.boundingBox();
  if (!box) throw new Error(`Cannot locate element: ${JSON.stringify(spec)}`);
  const x = box.x + box.width / 2 + (spec.dx || 0);
  const y = box.y + box.height / 2 + (spec.dy || 0);
  await page.evaluate(({ x, y }) => window.__demo?.setCursor(x, y), { x, y });
  await sleep(pause);
  return { x, y };
}

async function clickWithCursor(spec) {
  const point = await moveTo(spec, spec.movePause ?? 640);
  await page.evaluate(({ x, y }) => window.__demo?.ripple(x, y), point);
  await sleep(spec.ripplePause ?? 110);
  timeline.effects.push({type:'click', time:now()});
  await locatorFromSpec(spec).click();
  await sleep(spec.pause ?? 600);
}

async function smoothScroll(spec) {
  if (spec.selector || spec.role || spec.label || spec.placeholder || spec.text) {
    const locator = locatorFromSpec(spec);
    const handle = await locator.elementHandle();
    if (!handle) throw new Error(`Cannot locate scroll target: ${JSON.stringify(spec)}`);
    await page.evaluate(({ el, offset }) => {
      const y = window.scrollY + el.getBoundingClientRect().top - offset;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }, { el: handle, offset: spec.offset ?? 130 });
  } else {
    await page.evaluate(({ y }) => window.scrollTo({ top: y, behavior: 'smooth' }), { y: spec.y ?? 0 });
  }
  await sleep(spec.wait ?? 850);
}

const initial = plan.initial || {};
if (initial.url) {
  await page.goto(resolveUrl(initial.url), { waitUntil: initial.waitUntil || 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, 0));
}
await installOverlay(initial.caption || plan.scenes?.[0]?.caption || {});
await sleep(initial.waitMs ?? 700);

const cdp = await context.newCDPSession(page);
const frames = [];
let frameIndex = 0;
cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
  const filename = `frame-${String(frameIndex++).padStart(6, '0')}.jpg`;
  const filepath = path.join(frameDir, filename);
  fs.writeFileSync(filepath, Buffer.from(data, 'base64'));
  frames.push({ filename, timestamp: fs.statSync(filepath).mtimeMs / 1000 });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});

await cdp.send('Page.startScreencast', {
  format: 'jpeg',
  quality: plan.jpegQuality || 92,
  maxWidth: viewport.width,
  maxHeight: viewport.height,
  everyNthFrame: 1,
});
const recordStart = Date.now();
const timeline = { scenes: [], actions: [], effects: [] };
const now = () => (Date.now() - recordStart) / 1000;
const holdUntil = async (seconds) => {
  const remaining = seconds * 1000 - (Date.now() - recordStart);
  if (remaining > 0) await sleep(remaining);
};

try {
  for (const [sceneIndex, scene] of (plan.scenes || []).entries()) {
    await holdUntil(Number(scene.time || 0));
    const sceneStart = now();
    if (scene.caption) await installOverlay(scene.caption);

    for (const action of scene.actions || []) {
      const type = action.type;
      const actionStart = now();
      if (type === 'wait') await sleep(action.ms || 500);
      else if (type === 'goto') {
        await page.goto(resolveUrl(action.url), { waitUntil: action.waitUntil || 'networkidle' });
        if (action.scrollY != null) await page.evaluate((y) => window.scrollTo(0, y), action.scrollY);
        await installOverlay(currentCaption);
        await sleep(action.pause ?? 600);
      } else if (type === 'hover') {
        await moveTo(action);
        await locatorFromSpec(action).hover();
        await sleep(action.pause ?? 520);
      } else if (type === 'move') await moveTo(action, action.pause ?? 520);
      else if (type === 'click') await clickWithCursor(action);
      else if (type === 'fill') {
        const locator = locatorFromSpec(action);
        await locator.fill(action.value ?? '');
        await sleep(action.pause ?? 250);
      } else if (type === 'type') {
        const locator = locatorFromSpec(action);
        await clickWithCursor({ ...action, pause: 100 });
        const value = action.value ?? '';
        if (action.clear) await locator.fill('');
        if (action.insertText || /[^\x00-\x7F]/u.test(value)) {
          for (const ch of value) {
            timeline.effects.push({type:'key', time:now()});
            await page.keyboard.insertText(ch);
            await sleep(action.delay ?? 85);
          }
        } else {
          for (const ch of value) {
            timeline.effects.push({type:'key', time:now()});
            await locator.pressSequentially(ch, { delay: action.delay ?? 55 });
          }
        }
        await sleep(action.pause ?? 350);
      } else if (type === 'press') {
        await locatorFromSpec(action).press(action.key || 'Enter');
        await sleep(action.pause ?? 300);
      } else if (type === 'scroll') await smoothScroll(action);
      else if (type === 'waitFor') await locatorFromSpec(action).waitFor({ state: action.state || 'visible', timeout: action.timeout ?? 15000 });
      else if (type === 'screenshot') await page.screenshot({ path: path.resolve(action.path), fullPage: !!action.fullPage });
      else if (type === 'reload') {
        await page.reload({ waitUntil: action.waitUntil || 'networkidle' });
        await installOverlay(currentCaption);
      } else if (type === 'back') await page.goBack({ waitUntil: action.waitUntil || 'networkidle' });
      else if (type === 'caption') await installOverlay(action.caption || {});
      else throw new Error(`Unknown action type: ${type}`);
      timeline.actions.push({ type, start: actionStart, end: now() });
    }

    if (scene.until != null) await holdUntil(Number(scene.until));
    timeline.scenes.push({ index: sceneIndex + 1, start: sceneStart, end: now(), caption: scene.caption?.title || '' });
  }
} finally {
  timeline.end = now();
  await cdp.send('Page.stopScreencast').catch(() => {});
  await sleep(250);
  await browser.close();
}

if (frames.length < 1) throw new Error('No screencast frames captured');
const first = frames[0].timestamp;
const last = frames[frames.length - 1].timestamp;
const finalDuration = Math.max(0.25, timeline.end - (last - first));
const concatLines = [];
let previousTimestamp = null;
const unique = [];
for (const frame of frames) {
  if (previousTimestamp == null || frame.timestamp > previousTimestamp) unique.push(frame);
  previousTimestamp = frame.timestamp;
}
for (let i = 0; i < unique.length; i++) {
  const next = i + 1 < unique.length ? unique[i + 1].timestamp : last + finalDuration;
  concatLines.push(`file '${unique[i].filename}'`);
  concatLines.push(`duration ${Math.max(0.001, next - unique[i].timestamp).toFixed(6)}`);
}
concatLines.push(`file '${unique[unique.length - 1].filename}'`);
const concatPath = path.join(frameDir, 'frames.txt');
fs.writeFileSync(concatPath, concatLines.join('\n'));

execFileSync(plan.ffmpeg || 'ffmpeg', [
  '-n', '-v', 'error', '-f', 'concat', '-safe', '1', '-i', concatPath,
  '-vf', `fps=${fps},tpad=stop_mode=clone:stop_duration=1,format=yuv420p`, '-frames:v', String(Math.max(1, Math.round(timeline.end * fps))),
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
  '-movflags', '+faststart', outputPath,
], { stdio: 'inherit' });

fs.writeFileSync(timelinePath, JSON.stringify({ ...timeline, frameCount: unique.length, output: path.basename(outputPath) }, null, 2));
console.log(JSON.stringify({ output: outputPath, timeline: timelinePath, frameCount: unique.length, duration: timeline.end }, null, 2));
