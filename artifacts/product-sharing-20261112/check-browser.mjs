import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const folder = resolve('artifacts/product-sharing-20261112');
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-port=9237',
  `--user-data-dir=${folder}/edge-cdp-profile`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
  let target;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { target = (await (await fetch('http://127.0.0.1:9237/json/list')).json()).find(tab => tab.type === 'page'); if (target) break; } catch {}
    await pause(250);
  }
  if (!target) throw new Error('Browser did not start');
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0; const waiting = new Map();
  socket.onmessage = ({ data }) => { const reply = JSON.parse(data); if (reply.id && waiting.has(reply.id)) { const { resolve, reject } = waiting.get(reply.id); waiting.delete(reply.id); reply.error ? reject(new Error(JSON.stringify(reply.error))) : resolve(reply.result); } };
  const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++sequence; waiting.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expression => {
    const response = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
    return response.result.value;
  };
  await call('Page.enable');
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `
    Object.defineProperty(navigator, 'share', { configurable: true, value: async data => { window.lastShare = { text: data.text, files: data.files?.map(file => ({ name: file.name, size: file.size, type: file.type })) }; } });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.lastCopied = text; } } });
    HTMLAnchorElement.prototype.click = function () { window.lastDownload = this.download; };
  ` });
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await call('Page.navigate', { url: 'http://127.0.0.1:8080/artifacts/product-sharing-20261112/preview.html' });
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    ready = await evaluate(`!![...document.querySelectorAll('button')].find(button => button.textContent.includes('Share image + caption') && !button.disabled)`);
    if (ready) break;
    await pause(250);
  }
  assert.ok(ready, 'Share image should be ready');
  const dimensions = await evaluate(`(() => { const rect = document.querySelector('[role="dialog"]').getBoundingClientRect(); return { width: innerWidth, scrollWidth: document.documentElement.scrollWidth, left: rect.left, right: rect.right, scrollable: [...document.querySelectorAll('div')].some(el => getComputedStyle(el).overflowY === 'auto' && el.scrollHeight > el.clientHeight) }; })()`);
  assert.ok(dimensions.right <= dimensions.width + 1, JSON.stringify(dimensions));
  assert.ok(dimensions.left >= 0, JSON.stringify(dimensions));
  assert.ok(dimensions.scrollWidth <= dimensions.width, JSON.stringify(dimensions));
  assert.ok(dimensions.scrollable, 'Mobile content should scroll');
  await writeFile(`${folder}/mobile.png`, Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.includes('Share image + caption')).click()`);
  const shared = await evaluate('window.lastShare');
  assert.match(shared.text, /35,000/); assert.match(shared.text, /https:\/\/www.myplug.co.ke\/products\//);
  assert.equal(shared.files[0].type, 'image/jpeg'); assert.ok(shared.files[0].size > 0);
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent === 'Status / Story').click()`);
  await pause(300);
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.includes('Share image + caption')).click()`);
  assert.match((await evaluate('window.lastShare')).files[0].name, /-story.jpg$/);
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.includes('Save image')).click()`);
  assert.match(await evaluate('window.lastDownload'), /-story.jpg$/);
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Copy').click()`);
  assert.match(await evaluate('window.lastCopied'), /35,000/);
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  await pause(300);
  await writeFile(`${folder}/story-desktop.png`, Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  const result = { mobileLayout: dimensions, imageShare: true, priceAndLink: true, storyShare: true, imageDownload: true, captionCopy: true };
  await writeFile(`${folder}/browser-checks.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
  await call('Browser.close');
} finally { socket?.close(); edge.kill(); }
