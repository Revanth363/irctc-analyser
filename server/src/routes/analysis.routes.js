import { Router } from 'express';
import store, { buildDatasetId, addSearchHistory } from '../config/cache.js';
import { fetchTrainChartViaBrowser } from '../services/irctc/playwrightAcquisition.service.js';
import {
  buildStationIndexMap,
  normalizeCoachData,
  normalizeVacancyRecords,
} from '../services/analytics/normalization.service.js';
import { computeCoachSummary } from '../services/analytics/occupancy.service.js';
import { computeRouteOccupancy } from '../services/analytics/routeAnalytics.service.js';
import { rankVacantIntervals } from '../services/analytics/vacancyRanking.service.js';
import { buildSeatConnectionPlan } from '../services/analytics/journeyConnector.service.js';

const router = Router();

function resolveStretchIndices(dataset, fromStation, toStation) {
  const fromIdx = fromStation
    ? dataset.route.findIndex((s) => s.stationCode === fromStation)
    : 0;
  const toIdx = toStation
    ? dataset.route.findIndex((s) => s.stationCode === toStation)
    : dataset.route.length - 1;

  return {
    fromIndex: fromIdx >= 0 ? fromIdx : 0,
    toIndex: toIdx >= 0 && toIdx > (fromIdx >= 0 ? fromIdx : 0) ? toIdx : dataset.route.length - 1,
  };
}

router.post('/fetch', async (req, res) => {
  try {
    const {
      trainNo,
      journeyDate,
      classCode = '3A',
      chartType = 1,
      boardingStation,
    } = req.body;

    if (!trainNo || !journeyDate) {
      return res.status(400).json({ error: 'trainNo and journeyDate are required' });
    }

    const datasetId = buildDatasetId({ trainNo, journeyDate, classCode, chartType });

    // Return cached dataset if already fetched
    if (store.datasets.has(datasetId)) {
      const cached = store.datasets.get(datasetId);
      addSearchHistory({
        trainNo,
        trainName: cached.trainName,
        journeyDate,
        classCode,
        chartType,
      });
      return res.json({ datasetId, cached: true, overview: buildOverview(cached) });
    }

    // Fetch directly in memory via Playwright Chromium session
    const { schedule, trainComp, rawVacant, coachCompResults } =
      await fetchTrainChartViaBrowser({
        trainNo,
        journeyDate,
        classCode,
        chartType,
        boardingStation,
      });

    const stationMap = buildStationIndexMap(schedule.route);
    const remoteStation = trainComp?.remote || schedule.stationFrom;
    const trainSourceStation = trainComp?.from || schedule.stationFrom;
    const allCoaches = Array.isArray(trainComp?.cdd) ? trainComp.cdd : [];

    const coaches = coachCompResults.map((item) =>
      normalizeCoachData(item.coachName, item.classCode, item.data, stationMap)
    );
    const vacancyRecords = normalizeVacancyRecords(rawVacant, stationMap);

    const dataset = {
      datasetId,
      trainNo,
      trainName: trainComp?.trainName || schedule.trainName,
      journeyDate,
      classCode,
      chartType,
      sourceStation: trainSourceStation,
      destinationStation: trainComp?.to || schedule.stationTo,
      remoteStation,
      nextRemoteStation: trainComp?.nextRemote || null,
      chartOneDate: trainComp?.chartOneDate || null,
      chartTwoDate: trainComp?.chartTwoDate || null,
      availableClasses: [...new Set(allCoaches.map((c) => c.classCode))],
      route: schedule.route,
      coaches,
      vacancyRecords,
      retrievedAt: new Date().toISOString(),
    };

    store.datasets.set(datasetId, dataset);
    addSearchHistory({
      trainNo,
      trainName: dataset.trainName,
      journeyDate,
      classCode,
      chartType,
    });

    res.json({ datasetId, cached: false, overview: buildOverview(dataset) });
  } catch (err) {
    console.error('Fetch analysis error:', err.message);
    const isChartNotPrepared = /chart not prepared/i.test(err.message);
    res.status(isChartNotPrepared ? 404 : 502).json({
      error: isChartNotPrepared ? err.message : 'Failed to fetch chart data from IRCTC',
      details: err.message,
    });
  }
});

function buildOverview(dataset) {
  const totalBerths = dataset.coaches.reduce((sum, c) => sum + c.totalBerths, 0);
  return {
    datasetId: dataset.datasetId,
    trainNo: dataset.trainNo,
    trainName: dataset.trainName,
    journeyDate: dataset.journeyDate,
    classCode: dataset.classCode,
    chartType: dataset.chartType,
    sourceStation: dataset.sourceStation,
    destinationStation: dataset.destinationStation,
    chartOneDate: dataset.chartOneDate,
    chartTwoDate: dataset.chartTwoDate,
    availableClasses: dataset.availableClasses,
    coachesCount: dataset.coaches.length,
    totalBerths,
    vacancyRecordsCount: dataset.vacancyRecords.length,
    route: dataset.route,
    retrievedAt: dataset.retrievedAt,
  };
}

router.get('/:datasetId', (req, res) => {
  const dataset = store.datasets.get(req.params.datasetId);
  if (!dataset) return res.status(404).json({ error: 'Dataset not found in memory' });
  res.json(buildOverview(dataset));
});

router.get('/:datasetId/coaches', (req, res) => {
  const dataset = store.datasets.get(req.params.datasetId);
  if (!dataset) return res.status(404).json({ error: 'Dataset not found in memory' });

  const { fromIndex, toIndex } = resolveStretchIndices(
    dataset,
    req.query.fromStation,
    req.query.toStation
  );

  const coaches = dataset.coaches.map((c) => computeCoachSummary(c, fromIndex, toIndex));
  res.json({ fromIndex, toIndex, coaches });
});

router.get('/:datasetId/coaches/:coachName', (req, res) => {
  const dataset = store.datasets.get(req.params.datasetId);
  if (!dataset) return res.status(404).json({ error: 'Dataset not found in memory' });

  const coach = dataset.coaches.find((c) => c.coachName === req.params.coachName);
  if (!coach) return res.status(404).json({ error: 'Coach not found' });

  const { fromIndex, toIndex } = resolveStretchIndices(
    dataset,
    req.query.fromStation,
    req.query.toStation
  );

  res.json(computeCoachSummary(coach, fromIndex, toIndex));
});

router.get('/:datasetId/berths/:coachName/:berthNo', (req, res) => {
  const dataset = store.datasets.get(req.params.datasetId);
  if (!dataset) return res.status(404).json({ error: 'Dataset not found in memory' });

  const coach = dataset.coaches.find((c) => c.coachName === req.params.coachName);
  if (!coach) return res.status(404).json({ error: 'Coach not found' });

  const berth = coach.berths.find((b) => b.berthNo === Number(req.params.berthNo));
  if (!berth) return res.status(404).json({ error: 'Berth not found' });

  res.json({
    coachName: coach.coachName,
    classCode: coach.classCode,
    ...berth,
  });
});

router.get('/:datasetId/route-occupancy', (req, res) => {
  const dataset = store.datasets.get(req.params.datasetId);
  if (!dataset) return res.status(404).json({ error: 'Dataset not found in memory' });

  const segments = computeRouteOccupancy(dataset);
  res.json({ segments });
});

router.get('/:datasetId/vacancy-ranking', (req, res) => {
  const dataset = store.datasets.get(req.params.datasetId);
  if (!dataset) return res.status(404).json({ error: 'Dataset not found in memory' });

  const { fromStation, toStation, limit } = req.query;
  let fromIndex = null;
  let toIndex = null;
  if (fromStation && toStation) {
    const resolved = resolveStretchIndices(dataset, fromStation, toStation);
    const isFullRoute =
      resolved.fromIndex === 0 && resolved.toIndex === dataset.route.length - 1;
    if (!isFullRoute) {
      fromIndex = resolved.fromIndex;
      toIndex = resolved.toIndex;
    }
  }

  const rankings = rankVacantIntervals(dataset, {
    fromIndex,
    toIndex,
    limit: limit ? Number(limit) : 25,
  });
  res.json({ rankings });
});

router.get('/:datasetId/connect-seats', (req, res) => {
  const dataset = store.datasets.get(req.params.datasetId);
  if (!dataset) return res.status(404).json({ error: 'Dataset not found in memory' });

  const { fromStation, toStation } = req.query;
  const { fromIndex, toIndex } = resolveStretchIndices(dataset, fromStation, toStation);
  const plan = buildSeatConnectionPlan(dataset, fromIndex, toIndex);
  res.json(plan);
});

export default router;
