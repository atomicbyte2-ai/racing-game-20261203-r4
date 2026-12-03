// Headless-Chrome driver over CDP (Node stdlib only: global WebSocket).
// Usage:
//   node dev/cdp.mjs shot <url> <out.jpg> [waitMs]
//   node dev/cdp.mjs playtest <baseUrl>   (full autodrive race, track 1 then 2)
//   node dev/cdp.mjs keyboard <baseUrl>   (real key events: Enter, hold Up)
import { writeFileSync } from 'node:fs';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`;
const PORT = 9333;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome() {
  const { spawn } = await import('node:child_process');
  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--window-size=1280,800',
    '--no-sandbox',
    '--disable-gpu',
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return proc;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('chrome did not start');
}

async function connectPage() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) {
      pending.get(data.id)(data);
      pending.delete(data.id);
    } else if (data.method) {
      events.push(data);
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  const VK = { Enter: 13, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Space: 32 };
  const key = async (type, code, keyName) => {
    await send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: VK[code] ?? (keyName.length === 1 ? keyName.toUpperCase().charCodeAt(0) : 0) });
  };
  return { send, evaluate, key, close: () => ws.close(), events };
}

async function screenshot(page, out) {
  const r = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  writeFileSync(out, Buffer.from(r.result.data, 'base64'));
}

async function waitFor(page, expr, timeoutMs, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if (await page.evaluate(expr)) return true;
    } catch { /* page not ready */ }
    await sleep(250);
  }
  throw new Error(`timeout waiting for ${label}`);
}

const cmd = process.argv[2];
const chrome = await launchChrome();
try {
  const page = await connectPage();
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  if (cmd === 'snap') {
    const [, , , url, out, waitMs] = process.argv;
    await page.send('Page.navigate', { url });
    await waitFor(page, `window.__race`, Number(waitMs || 15000), '__race');
    await sleep(1500);
    await screenshot(page, out);
    console.log(`saved ${out}`);
  } else if (cmd === 'shot') {
    const [, , , url, out, waitMs] = process.argv;
    await page.send('Page.navigate', { url });
    await waitFor(page, `window.__race && window.__race.shotReady`, Number(waitMs || 30000), 'shotReady');
    await sleep(400);
    await screenshot(page, out);
    console.log(`saved ${out}`);
  } else if (cmd === 'playtest') {
    const base = process.argv[3];
    for (const track of [0, 1]) {
      await page.send('Page.navigate', { url: `${base}/?autodrive=1&seed=7` });
      await waitFor(page, `window.__race`, 15000, '__race');
      await page.evaluate(`window.__race.startRace(${track})`);
      await waitFor(page, `window.__race.state === 'racing'`, 15000, 'racing');
      console.log(`track ${track + 1}: racing started, ${await page.evaluate('window.__race.trackName')}`);
      const start = Date.now();
      let lastLog = 0;
      while (Date.now() - start < 240000) {
        const st = await page.evaluate(`({state: window.__race.state, lap: window.__race.lap, pos: window.__race.position, speed: window.__race.speed, time: window.__race.time, finished: window.__race.playerFinished})`);
        if (Date.now() - lastLog > 10000) {
          console.log(`  t=${st.time.toFixed(1)}s lap=${st.lap} pos=${st.pos} speed=${Math.round(st.speed)} state=${st.state}`);
          lastLog = Date.now();
        }
        if (st.state === 'finished') {
          console.log(`  FINISHED track ${track + 1}: time=${st.time.toFixed(2)}s pos=${st.pos} wall=${((Date.now() - start) / 1000).toFixed(1)}s`);
          break;
        }
        await sleep(500);
      }
      const finalState = await page.evaluate('window.__race.state');
      if (finalState !== 'finished') console.log(`  TIMEOUT track ${track + 1}: state=${finalState}`);
    }
  } else if (cmd === 'keyboard') {
    const base = process.argv[3];
    await page.send('Page.navigate', { url: `${base}/` });
    await waitFor(page, `window.__race`, 15000, '__race');
    console.log('title screen:', await page.evaluate('window.__race.screen'));
    await page.key('keyDown', 'Enter', 'Enter');
    await page.key('keyUp', 'Enter', 'Enter');
    await sleep(500);
    console.log('after Enter:', await page.evaluate('window.__race.screen'), await page.evaluate('window.__race.state'));
    // Wait for GO, then hold Up for 2.5s and check speed.
    await waitFor(page, `window.__race.state === 'racing'`, 15000, 'racing');
    await page.key('keyDown', 'ArrowUp', 'ArrowUp');
    await sleep(2500);
    const speed = await page.evaluate('window.__race.speed');
    console.log('speed after holding Up 2.5s:', Math.round(speed), 'px/s');
    await page.key('keyUp', 'ArrowUp', 'ArrowUp');
    // Steer left briefly, check the car still moves.
    await page.key('keyDown', 'ArrowLeft', 'ArrowLeft');
    await sleep(800);
    await page.key('keyUp', 'ArrowLeft', 'ArrowLeft');
    console.log('keyboard test done, speed now:', Math.round(await page.evaluate('window.__race.speed')));
  } else {
    console.log('unknown command');
    process.exitCode = 2;
  }
  page.close();
} finally {
  chrome.kill();
}
