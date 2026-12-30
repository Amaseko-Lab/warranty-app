// Drives the debug app on a connected emulator over adb (see .github/workflows/phone-check.yml).
// The page is worked through the web view's debugging port, which only debug builds open.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const APP = 'com.amasekolab.warranties';
const [apk, releaseApk] = process.argv.slice(2);
const out = 'phone-check';
mkdirSync(out, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 180_000 });
const sh = (cmd) => adb('shell', cmd);
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
const results = [];
const check = (name, ok, more = '') => {
  results.push({ name, ok: !!ok, more });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${more ? `  (${more})` : ''}`);
};
const picture = (name) => writeFileSync(`${out}/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));
async function until(what, seconds, test) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    try {
      const got = await test();
      if (got) return got;
    } catch {
      // Not ready yet.
    }
    if (Date.now() > end) throw new Error(`Timed out: ${what}`);
    await sleep(1);
  }
}

let port = 9300;
/** Runs JavaScript in the app's page. */
async function page(code) {
  const pid = sh(`pidof ${APP}`).trim();
  const local = ++port;
  adb('forward', `tcp:${local}`, `localabstract:webview_devtools_remote_${pid}`);
  try {
    const [target] = (await (await fetch(`http://127.0.0.1:${local}/json`)).json()).filter((t) => t.type === 'page');
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => ((socket.onopen = ok), (socket.onerror = no)));
    const answer = await new Promise((ok) => {
      socket.onmessage = (m) => ok(JSON.parse(m.data));
      socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(async()=>{${HELPERS}${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true } }));
    });
    socket.close();
    if (answer.result?.exceptionDetails) throw new Error(answer.result.exceptionDetails.exception?.description ?? 'page error');
    return answer.result?.result?.value;
  } finally {
    adb('forward', '--remove', `tcp:${local}`);
  }
}
const HELPERS = `
  const wait = (ms = 400) => new Promise((r) => setTimeout(r, ms));
  const find = (name) => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim().includes(name));
  const press = async (name) => { const b = find(name); if (!b) throw new Error('No button: ' + name + ' in ' + document.body.innerText.slice(0, 200)); b.click(); await wait(); };
  const type = async (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); await wait(); };
`;
const text = () => page('return document.body.innerText');
const open = async () => {
  sh(`am start -W -n ${APP}/.MainActivity`);
  await until('the app opens', 60, async () => (await text()).length > 20);
};
/** The tap point of something on the screen, by its text. */
function onScreen(pattern) {
  sh('uiautomator dump /sdcard/ui.xml');
  for (const [node] of sh('cat /sdcard/ui.xml').matchAll(/<node [^>]*>/g)) {
    const words = `${/ text="([^"]*)"/.exec(node)?.[1] ?? ''} ${/content-desc="([^"]*)"/.exec(node)?.[1] ?? ''}`;
    const box = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
    if (pattern.test(words) && box) return [(+box[1] + +box[3]) >> 1, (+box[2] + +box[4]) >> 1];
  }
  return null;
}
const tap = async (pattern, what) => {
  const [x, y] = await until(what, 30, () => onScreen(pattern));
  sh(`input tap ${x} ${y}`);
  await sleep(2);
};
const alertsShown = () => sh('dumpsys notification --noredact').split('NotificationRecord').filter((r) => r.includes(APP)).join('\n');
const alarmSet = () => sh('dumpsys alarm').includes(`${APP}.ALERT`);
/** HH:MM on the phone, some minutes from now. */
const clock = (minutes) => sh(`date -d @$(( $(date +%s) + ${minutes * 60} )) +%H:%M`).trim();
const setAlertTime = (hhmm) => page(`await press('Settings'); await type(document.querySelector('#alert-time'), '${hhmm}'); await press('Back');`);

async function run() {
  console.log(`Android ${sh('getprop ro.build.version.release').trim()}, web view ${/versionName=(\S+)/.exec(sh('dumpsys package com.google.android.webview'))?.[1]}`);
  adb('install', '-r', apk);
  await open();
  await sleep(2);
  picture('1-empty');
  check('opens on the empty screen', (await text()).includes('Add your first warranty'));
  check('alerts need permission first', !sh(`dumpsys package ${APP}`).includes('POST_NOTIFICATIONS: granted=true'));

  await page(`await press('Add warranty'); await type(document.querySelector('[data-field=name] input'), 'Test kettle'); await press('End date');
    const t = new Date(Date.now() + 864e5); const day = [t.getFullYear(), String(t.getMonth() + 1).padStart(2, '0'), String(t.getDate()).padStart(2, '0')].join('-');
    await type(document.querySelector('[data-field=term] input[type=date]'), day);`);
  picture('2-add');
  await page(`await press('Save')`);
  await sleep(2);
  picture('3-permission');
  await tap(/^Allow\s*$/, 'Android asks to allow alerts');
  check('asks to allow alerts after the first save', sh(`dumpsys package ${APP}`).includes('POST_NOTIFICATIONS: granted=true'));
  picture('4-warranty');

  // A large receipt photo goes in through the same input that the camera and gallery fill.
  await page(`await press('Edit'); await press('More details');
    const c = document.createElement('canvas'); c.width = 3000; c.height = 4000; const g = c.getContext('2d'); g.fillStyle = '#ded9cc'; g.fillRect(0, 0, 3000, 4000); g.fillStyle = '#333'; g.font = '200px sans-serif'; g.fillText('SAMPLE RECEIPT', 400, 600);
    const files = new DataTransfer(); files.items.add(new File([await new Promise((ok) => c.toBlob(ok, 'image/jpeg'))], 'receipt.jpg', { type: 'image/jpeg' }));
    const input = document.querySelectorAll('.photo-button input')[1]; input.files = files.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 50 && !document.querySelector('.thumb img'); i++) await wait(); await press('Save');`);
  const size = await until('the photo is kept', 20, () => page(`const i = document.querySelector('.thumb img'); return i && i.naturalWidth + 'x' + i.naturalHeight;`));
  check('a receipt photo is shrunk and kept', size === '1350x1800', size);
  picture('4b-photo');
  await page(`await press('Back')`);
  await setAlertTime(clock(2));
  picture('5-home');
  check('one alarm is set', alarmSet());
  sh('input keyevent KEYCODE_HOME');
  await sleep(2);
  // What Android does when it needs memory. A force stop is different: that also drops alarms, on every app.
  sh(`run-as ${APP} kill -9 $(pidof ${APP})`);
  await sleep(2);
  let running = '';
  try {
    running = sh(`pidof ${APP}`).trim();
  } catch {
    // Not running: that is the point.
  }
  check('the app is closed', !running, running);
  const started = Date.now();
  await until('the alert comes with the app closed', 300, () => alertsShown().includes('Test kettle')).then(
    () => check('the alert comes with the app closed', true, `${Math.round((Date.now() - started) / 1000)} s after closing, set for about 120 s`),
    (e) => check('the alert comes with the app closed', false, e.message),
  );
  sh('cmd statusbar expand-notifications');
  await sleep(3);
  picture('6-alert');
  await tap(/Test kettle/, 'the alert is on the shade');
  await until('the app opens from the alert', 60, async () => (await text()).includes('Covered until')).then(
    () => check('tapping the alert opens that warranty', true),
    (e) => check('tapping the alert opens that warranty', false, e.message),
  );
  picture('7-from-alert');
  sh('input keyevent KEYCODE_BACK');
  await sleep(2);
  check('Back returns to the list', (await text()).includes('Next to end') || !!(await page(`return find('Add warranty')`)) || (await text()).includes('Add warranty'));

  // Restart with an alert still to come, and don't open the app again.
  await setAlertTime(clock(5));
  check('an alarm is set before the restart', alarmSet());
  adb('reboot');
  await sleep(15);
  await until('the phone restarts', 240, () => sh('getprop sys.boot_completed').trim() === '1');
  sh('input keyevent 82');
  await until('the alarm is set again after a restart', 180, alarmSet).then(
    () => check('the alarm is set again after a restart', true),
    (e) => check('the alarm is set again after a restart', alertsShown().includes('Test kettle'), e.message),
  );
  await until('the alert comes after a restart', 480, () => alertsShown().includes('Test kettle')).then(
    () => check('the alert comes after a restart, without opening the app', true),
    (e) => check('the alert comes after a restart, without opening the app', false, e.message),
  );

  // An update over the top keeps the data and the alarm.
  await open();
  await setAlertTime(clock(120));
  adb('install', '-r', apk);
  await sleep(5);
  check('the alarm is set again after an update', alarmSet());
  await open();
  check('an update keeps the warranties', (await text()).includes('Test kettle'));

  // Save a backup through Android's own screen, wipe the app, and open the backup again.
  await page(`await press('Settings'); await press('Save a backup');`);
  await tap(/\bSAVE\b/i, 'Android asks where to save');
  await until('the backup is saved', 30, async () => (await text()).includes('Backup saved')).then(
    () => check('a backup saves', true),
    (e) => check('a backup saves', false, e.message),
  );
  await sleep(1);
  picture('8-backup');
  sh(`pm clear ${APP}`);
  await open();
  check('the app is empty after a wipe', (await text()).includes('Add your first warranty'));
  await page(`await press('Settings'); await press('Restore from a backup');`);
  await tap(/^covered-backup/, 'the backup is offered');
  await until('the backup is restored', 30, async () => (await text()).includes('Restored 1')).then(
    () => check('the backup opens on an empty phone', true),
    (e) => check('the backup opens on an empty phone', false, e.message),
  );
  await page(`await press('Back'); document.querySelector('.row').click(); await wait(1500);`);
  check('the receipt photo came back too', (await page(`return document.querySelector('.thumb img')?.naturalWidth`)) === 1350);
  picture('9-restored');

  // The release build has no debugging port, so this one goes by what is on the screen.
  adb('uninstall', APP);
  adb('install', releaseApk);
  sh(`am start -W -n ${APP}/.MainActivity`);
  await tap(/Add warranty/, 'the release build opens');
  await until('the form opens', 30, () => onScreen(/What is it\?/)).then(
    () => check('the signed release build installs and works', true),
    (e) => check('the signed release build installs and works', false, e.message),
  );
  picture('10-release');
  check('the release build can’t be debugged', !/DEBUGGABLE/.test(sh(`dumpsys package ${APP}`)));
  check('no crashes', !sh('logcat -d -b crash').includes(APP));
}

try {
  await run();
} catch (e) {
  check('the check ran to the end', false, e.message);
  try {
    picture('stopped-here');
    console.log(await text().catch((x) => x.message));
    console.log(sh('uiautomator dump /sdcard/ui.xml'), sh('cat /sdcard/ui.xml').slice(0, 3000));
    writeFileSync(`${out}/log.txt`, sh('logcat -d -t 3000'));
  } catch {
    // Nothing more to collect.
  }
}
writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2));
process.exit(results.every((r) => r.ok) ? 0 : 1);
