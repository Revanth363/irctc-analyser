import irctcClient from './irctcClient.js';
import store from '../../config/cache.js';

const TRAIN_LIST_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

/**
 * Fetch and parse IRCTC trainList into [{ trainNumber, trainName, value, label }].
 */
export async function getTrainList() {
  const now = Date.now();
  if (store.trainList && store.trainListFetchedAt && now - store.trainListFetchedAt < TRAIN_LIST_TTL_MS) {
    return store.trainList;
  }

  const { data } = await irctcClient.get('/eticketing/trainList');
  const raw = typeof data === 'string' ? data : String(data);

  // Format: comma-separated or newline-separated entries like "12656 - NAVJEEVAN SF EXP"
  const entries = raw
    .split(/[\r\n,]+/)
    .map((line) => line.trim().replace(/^["']|["']$/g, ''))
    .filter((line) => /^\d{4,5}\s*-\s*.+/.test(line))
    .map((line) => {
      const idx = line.indexOf('-');
      const trainNumber = line.slice(0, idx).trim();
      const trainName = line.slice(idx + 1).trim();
      return {
        trainNumber,
        trainName,
        value: trainNumber,
        label: `${trainNumber} - ${trainName}`,
      };
    });

  store.trainList = entries;
  store.trainListFetchedAt = now;
  return entries;
}

export async function searchTrains(query) {
  const list = await getTrainList();
  if (!query || !query.trim()) return list.slice(0, 20);
  const q = query.trim().toLowerCase();
  return list
    .filter(
      (t) =>
        t.trainNumber.toLowerCase().includes(q) ||
        t.trainName.toLowerCase().includes(q)
    )
    .slice(0, 25);
}
