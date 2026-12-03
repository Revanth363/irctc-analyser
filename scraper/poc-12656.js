import { chromium } from 'playwright';
import fs from 'fs';

const TRAIN_NO = '12656';
const BOARDING_STATION = 'OGL';
const CLASS_CODE = '3A';

async function run() {
  console.log('Launching headed Chromium...');
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  const captured = {
    schedule: null,
    trainComposition: null,
    vacantBerth: null,
    coachComposition: {},
  };

  page.on('request', (req) => {
    if (req.url().includes('/online-charts/api/')) {
      console.log(`[request] ${req.method()} ${req.url()} payload=${req.postData()}`);
    }
  });

  page.on('response', async (response) => {
    const url = response.url();
    if (response.status() !== 200) return;
    try {
      if (url.includes('/trnscheduleenquiry/')) {
        captured.schedule = await response.json();
        console.log(`[captured] schedule: ${captured.schedule?.stationList?.length ?? 0} stations`);
      } else if (url.includes('/online-charts/api/trainComposition')) {
        captured.trainComposition = await response.json();
        console.log(`[captured] trainComposition: ${captured.trainComposition?.cdd?.length ?? 0} coaches`);
      } else if (url.includes('/online-charts/api/vacantBerth')) {
        captured.vacantBerth = await response.json();
        console.log(`[captured] vacantBerth: ${captured.vacantBerth?.vbd?.length ?? 0} records`);
      } else if (url.includes('/online-charts/api/coachComposition')) {
        const data = await response.json();
        const coachName = data?.bdd?.[0]?.coachName || `coach_${Object.keys(captured.coachComposition).length + 1}`;
        captured.coachComposition[coachName] = data;
        console.log(`[captured] coachComposition (${coachName}): ${data?.bdd?.length ?? 0} berths`);
      }
    } catch {
      // ignore non-JSON
    }
  });

  console.log('1. Opening https://www.irctc.co.in/online-charts/ ...');
  await page.goto('https://www.irctc.co.in/online-charts/', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });

  // 2. Type train number into the Train Name/Number react-select input
  console.log(`2. Searching train ${TRAIN_NO}...`);
  await page.getByText('Train Name/Number*').click();
  await page.keyboard.type(TRAIN_NO, { delay: 50 });

  // Wait for autocomplete option and click it, while listening for schedule response
  const schedulePromise = page.waitForResponse(
    (res) => res.url().includes(`/trnscheduleenquiry/${TRAIN_NO}`) && res.status() === 200,
    { timeout: 20000 }
  );
  const option = page.locator(`text=/^${TRAIN_NO}\\s*-/`).first();
  await option.waitFor({ state: 'visible', timeout: 15000 });
  await option.click();
  await schedulePromise;

  // 3. Select Boarding Station (OGL)
  console.log(`3. Selecting boarding station ${BOARDING_STATION}...`);
  await page.getByText('Boarding Station*').click();
  await page.keyboard.type(BOARDING_STATION, { delay: 50 });
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');

  // 4. Click "Get Train Chart" and wait for trainComposition
  console.log('4. Clicking Get Train Chart...');
  const compPromise = page.waitForResponse(
    (res) => res.url().includes('/online-charts/api/trainComposition') && res.status() === 200,
    { timeout: 20000 }
  );
  await page.getByRole('button', { name: /Get Train Chart/i }).click();
  const compRes = await compPromise;
  captured.trainComposition = await compRes.json();

  fs.writeFileSync('d:/irctc_analyser/scraper/captured-12656.json', JSON.stringify(captured, null, 2));
  console.log('Saved schedule + trainComposition to captured-12656.json');
  console.log('chartStatus:', JSON.stringify(captured.trainComposition?.chartStatusResponseDto), 'error:', captured.trainComposition?.error);

  const remoteStation = captured.trainComposition?.remote || 'MAS';
  const trainSourceStation = captured.trainComposition?.from || 'MAS';

  // 5. Fetch vacantBerth directly inside the live browser session
  console.log('5. Fetching vacantBerth via page.evaluate(fetch)...');
  captured.vacantBerth = await page.evaluate(async ({ trainNo, boardingStation, remoteStation, trainSourceStation, cls, jDate }) => {
    const res = await fetch('/online-charts/api/vacantBerth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ trainNo, boardingStation, remoteStation, trainSourceStation, chartType: 1, cls, jDate }),
    });
    return res.json();
  }, { trainNo: TRAIN_NO, boardingStation: BOARDING_STATION, remoteStation, trainSourceStation, cls: CLASS_CODE, jDate: '2026-12-03' });
  console.log(`vacantBerth records: ${captured.vacantBerth?.vbd?.length ?? 0}`);

  // 6. Fetch coachComposition for B1 directly inside the live browser session
  console.log('6. Fetching coachComposition (B1) via page.evaluate(fetch)...');
  captured.coachComposition.B1 = await page.evaluate(async ({ trainNo, boardingStation, remoteStation, trainSourceStation, cls, jDate }) => {
    const res = await fetch('/online-charts/api/coachComposition', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ trainNo, boardingStation, remoteStation, trainSourceStation, jDate, coach: 'B1', cls }),
    });
    return res.json();
  }, { trainNo: TRAIN_NO, boardingStation: BOARDING_STATION, remoteStation, trainSourceStation, cls: CLASS_CODE, jDate: '2026-12-03' });
  console.log(`coachComposition (B1) berths: ${captured.coachComposition.B1?.bdd?.length ?? 0}`);

  fs.writeFileSync('d:/irctc_analyser/scraper/captured-12656.json', JSON.stringify(captured, null, 2));
  console.log('\nSaved all captured responses to d:/irctc_analyser/scraper/captured-12656.json');

  await browser.close();
}

run().catch((err) => {
  console.error('PoC error:', err.message);
  process.exit(1);
});
