import { chromium } from 'playwright';

const URL = 'https://www.irctc.co.in/online-charts/';

async function runTest(label, launchOpts) {
  console.log(`\n--- ${label} ---`);
  let browser;
  try {
    browser = await chromium.launch(launchOpts);
    const page = await browser.newPage();
    const res = await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 20000 });
    const title = await page.title();
    console.log(`SUCCESS: status=${res?.status()} title="${title}"`);
  } catch (err) {
    console.log(`FAILED: ${err.message.split('\n')[0]}`);
  } finally {
    if (browser) await browser.close();
  }
}

await runTest('Test 1: headless: false (bundled Chromium)', { headless: false });
await runTest('Test 2: channel: "chrome", headless: false', { channel: 'chrome', headless: false });
await runTest('Test 3: headless: true, --disable-http2', {
  headless: true,
  args: ['--disable-http2'],
});
