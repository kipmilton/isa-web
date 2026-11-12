import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'myplug-share-ui-'));
const browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9337', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
let socket;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
  let pages;
  for (let i = 0; i < 80; i++) {
    try { pages = await (await fetch('http://127.0.0.1:9337/json')).json(); if (pages.some(p => p.type === 'page')) break; } catch {}
    await pause(250);
  }
  assert.ok(pages, 'Edge started');
  socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  socket.onmessage = event => { const message = JSON.parse(event.data); if (message.method === 'Runtime.exceptionThrown') console.log('Browser exception:', JSON.stringify(message.params)); if (message.id) { const callback = pending.get(message.id); pending.delete(message.id); message.error ? callback.reject(message.error) : callback.resolve(message.result); } };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expression => {
    const value = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (value.exceptionDetails) throw new Error(JSON.stringify(value.exceptionDetails));
    return value.result.value;
  };
  const waitFor = async expression => {
    for (let i = 0; i < 120; i++) { if (await evaluate(expression)) return; await pause(250); }
    console.log(await evaluate('document.body.innerText'));
    const shot = await send('Page.captureScreenshot', {format:'png'});
    await fs.writeFile('artifacts/product-share-update/browser-failure.png', Buffer.from(shot.data, 'base64'));
    throw new Error(`Timed out: ${expression}`);
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://127.0.0.1:8092/artifacts/product-share-update/share-preview.html' });
  await waitFor(`!!document.querySelector('[role="dialog"]') && [...document.querySelectorAll('button')].some(b => b.textContent === 'Instagram' && !b.disabled)`);
  const click = text => evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)}).click()`);
  const measure = () => evaluate(`(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const image = dialog.querySelector('img');
    const footer = [...dialog.children].find(e => e.classList.contains('space-y-3'));
    const rect = e => { const r = e.getBoundingClientRect(); return { top:r.top, bottom:r.bottom, left:r.left, right:r.right }; };
    return { dialog:rect(dialog), image:rect(image), footer:rect(footer), width:innerWidth, height:innerHeight, hasCaption:!!dialog.querySelector('details') };
  })()`);
  const assertLayout = value => {
    assert.ok(value.dialog.top >= -1 && value.dialog.bottom <= value.height + 1, JSON.stringify(value));
    assert.ok(value.dialog.left >= -1 && value.dialog.right <= value.width + 1, JSON.stringify(value));
    assert.ok(value.footer.top >= value.image.bottom, 'Actions start below photo: '+JSON.stringify(value));
    assert.equal(value.hasCaption, false, 'Caption is hidden from popup');
  };
  const screenshot = async name => {
    await pause(350);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(`artifacts/product-share-update/${name}.png`, Buffer.from(data, 'base64'));
  };
  assertLayout(await measure());
  assert.equal(await evaluate(`document.querySelector('[role="dialog"]').innerText.includes('A thoughtful collection')`), false);
  assert.ok(await evaluate(`document.querySelector('a[href^="https://wa.me/"]').href.includes('preview-product')`));
  await screenshot('mobile-send-link');
  await click('Post status');
  await pause(150);
  assertLayout(await measure());
  assert.equal(await evaluate(`!!document.querySelector('a[href^="https://wa.me/"]')`), false, 'Status never uses text-only WhatsApp URL');
  await screenshot('mobile-post-status');
  await click('Share to Status');
  await waitFor('window.shareCalls.length === 1');
  let calls = await evaluate('window.shareCalls');
  assert.equal(calls[0].files.length, 1);
  assert.equal(calls[0].files[0].type, 'image/jpeg');
  assert.ok(calls[0].files[0].size > 0);
  assert.ok(calls[0].text.includes('preview-product'));
  assert.equal(calls[0].text, await evaluate('window.copiedText'));
  assert.ok(/^https:\/\/www\.myplug\.co\.ke\/products\//.test(calls[0].text));
  assert.ok(!calls[0].text.includes('\\n'), 'Image caption contains only the product link');
  await evaluate('window.rejectClipboard = true');
  await click('Share to Status');
  await waitFor('window.shareCalls.length === 2');
  calls = await evaluate('window.shareCalls');
  assert.equal(calls[1].files.length, 1, 'Clipboard rejection must not block image sharing');
  await evaluate('window.allowFiles = false');
  await click('Share to Status');
  await pause(350);
  assert.equal(await evaluate('window.shareCalls.length'), 2, 'Unsupported images never fall back to text-only sharing');

  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 1, mobile: true });
  await pause(150);
  assertLayout(await measure());
  assert.ok(await evaluate(`(() => {const r=[...document.querySelectorAll('button')].find(b => b.textContent.trim()==='Share to Status').getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight;})()`));
  await screenshot('small-mobile-post-status');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  await pause(150);
  assertLayout(await measure());
  await screenshot('desktop-post-status');
  console.log('Passed browser checks: mobile/desktop layout, hidden caption, fixed actions on small screens, status JPEG + product-link caption, clipboard-denied image sharing, no text-only fallback.');
} finally {
  if (socket?.readyState === WebSocket.OPEN) socket.close();
  browser.kill();
}
