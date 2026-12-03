import { chromium } from 'playwright';

let browserInstance = null;

async function getBrowser() {
  if (browserInstance && browserInstance.isConnected()) {
    return browserInstance;
  }
  browserInstance = await chromium.launch({
    headless: false,
    args: ['--window-position=-32000,-32000'],
  });
  return browserInstance;
}

function normalizeSchedule(rawSchedule, trainNo) {
  const stationList = Array.isArray(rawSchedule?.stationList) ? rawSchedule.stationList : [];
  const route = stationList.map((stn, index) => ({
    sequence: index + 1,
    index,
    stationCode: stn.stationCode,
    stationName: stn.stationName,
    arrivalTime: stn.arrivalTime === '--' ? null : stn.arrivalTime,
    departureTime: stn.departureTime === '--' ? null : stn.departureTime,
    distance: Number(stn.distance) || 0,
    dayCount: Number(stn.dayCount) || 1,
    haltTime: stn.haltTime || null,
  }));

  return {
    trainNumber: rawSchedule?.trainNumber || trainNo,
    trainName: rawSchedule?.trainName || '',
    stationFrom: rawSchedule?.stationFrom || route[0]?.stationCode || '',
    stationTo: rawSchedule?.stationTo || route[route.length - 1]?.stationCode || '',
    duration: rawSchedule?.duration || '',
    route,
  };
}

/**
 * Fetch schedule, trainComposition, vacantBerth, and all coachComposition records
 * directly in memory via a headed Playwright Chromium session.
 */
export async function fetchTrainChartViaBrowser({
  trainNo,
  journeyDate,
  classCode = '3A',
  chartType = 1,
  boardingStation,
}) {
  const browser = await getBrowser();
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    console.log(`[playwright] Opening online-charts for ${trainNo}...`);
    await page.goto('https://www.irctc.co.in/online-charts/', {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });

    // 1. Search train and capture schedule
    await page.getByText('Train Name/Number*').click();
    await page.keyboard.type(trainNo, { delay: 40 });

    const schedulePromise = page.waitForResponse(
      (res) => res.url().includes(`/trnscheduleenquiry/${trainNo}`) && res.status() === 200,
      { timeout: 45000 }
    );
    const option = page.locator(`text=/^${trainNo}\\s*-/`).first();
    await option.waitFor({ state: 'visible', timeout: 15000 });
    await option.click();
    const scheduleRes = await schedulePromise;
    const rawSchedule = await scheduleRes.json();
    const schedule = normalizeSchedule(rawSchedule, trainNo);

    const effectiveBoarding = boardingStation || schedule.stationFrom;

    // 2. Select Boarding Station
    await page.getByText('Boarding Station*').click();
    await page.keyboard.type(effectiveBoarding, { delay: 40 });
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');

    // 3. Click Get Train Chart and capture trainComposition
    const compPromise = page.waitForResponse(
      (res) => res.url().includes('/online-charts/api/trainComposition') && res.status() === 200,
      { timeout: 45000 }
    );
    await page.getByRole('button', { name: /Get Train Chart/i }).click();
    const compRes = await compPromise;
    const trainComp = await compRes.json();

    if (trainComp?.error || !Array.isArray(trainComp?.cdd) || trainComp.cdd.length === 0) {
      throw new Error(trainComp?.error || 'Chart not prepared yet for this train/date.');
    }

    const remoteStation = trainComp?.remote || schedule.stationFrom;
    const trainSourceStation = trainComp?.from || schedule.stationFrom;
    const latestChartType = trainComp?.chartTwoDate ? 2 : (chartType || 1);
    const allCoaches = Array.isArray(trainComp?.cdd) ? trainComp.cdd : [];
    const classCoaches = allCoaches.filter((c) => c.classCode === classCode);

    // 4. Fetch vacantBerth in-page
    console.log(`[playwright] Fetching vacantBerth (${classCode})...`);
    const rawVacant = await page.evaluate(
      async ({ trainNo, boardingStation, remoteStation, trainSourceStation, chartType, cls, jDate }) => {
        const res = await fetch('/online-charts/api/vacantBerth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            trainNo,
            boardingStation,
            remoteStation,
            trainSourceStation,
            chartType,
            cls,
            jDate,
          }),
        });
        return res.json();
      },
      {
        trainNo,
        boardingStation: effectiveBoarding,
        remoteStation,
        trainSourceStation,
        chartType: latestChartType,
        cls: classCode,
        jDate: journeyDate,
      }
    );

    // 5. Fetch coachComposition for each coach of the selected class (15s timeout + 1 retry)
    const coachCompResults = [];
    for (const c of classCoaches) {
      let fetched = false;
      for (let attempt = 1; attempt <= 2 && !fetched; attempt++) {
        console.log(`[playwright] Fetching coachComposition (${c.coachName}, attempt ${attempt})...`);
        try {
          const data = await page.evaluate(
            async ({ trainNo, boardingStation, remoteStation, trainSourceStation, jDate, coach, cls }) => {
              const res = await fetch('/online-charts/api/coachComposition', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                signal: AbortSignal.timeout(15000),
                body: JSON.stringify({
                  trainNo,
                  boardingStation,
                  remoteStation,
                  trainSourceStation,
                  jDate,
                  coach,
                  cls,
                }),
              });
              return res.json();
            },
            {
              trainNo,
              boardingStation: effectiveBoarding,
              remoteStation,
              trainSourceStation,
              jDate: journeyDate,
              coach: c.coachName,
              cls: classCode,
            }
          );
          coachCompResults.push({ coachName: c.coachName, classCode: c.classCode, data });
          fetched = true;
        } catch (err) {
          console.warn(`[playwright] ${c.coachName} attempt ${attempt} failed: ${err.message}`);
        }
      }
    }

    return {
      schedule,
      trainComp,
      rawVacant,
      coachCompResults,
    };
  } finally {
    await context.close();
  }
}
