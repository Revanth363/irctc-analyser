import { Router } from 'express';
import { searchTrains } from '../services/irctc/trainList.service.js';
import { getTrainSchedule } from '../services/irctc/schedule.service.js';
import { getSearchHistory } from '../config/cache.js';

const router = Router();

router.get('/search', async (req, res) => {
  try {
    const q = req.query.q || '';
    const results = await searchTrains(q);
    res.json({ trains: results });
  } catch (err) {
    console.error('Train search error:', err.message);
    res.status(502).json({ error: 'Failed to fetch train list from IRCTC', details: err.message });
  }
});

router.get('/history', (_req, res) => {
  res.json({ history: getSearchHistory() });
});

router.get('/:trainNo/schedule', async (req, res) => {
  try {
    const schedule = await getTrainSchedule(req.params.trainNo);
    res.json(schedule);
  } catch (err) {
    console.error('Schedule error:', err.message);
    res.status(502).json({ error: 'Failed to fetch train schedule from IRCTC', details: err.message });
  }
});

export default router;
