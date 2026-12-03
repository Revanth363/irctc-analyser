/**
 * In-memory cache and 6-train search history store.
 * No database required.
 */

const MAX_HISTORY = 6;

const store = {
  trainList: null,          // Cached parsed train list
  trainListFetchedAt: null, // Timestamp
  schedules: new Map(),     // trainNo -> schedule data
  datasets: new Map(),      // datasetId -> normalized dataset
  history: [],              // Up to 6 recent train searches
};


/**
 * Build canonical dataset key: trainNo_jDate_cls_chartType
 */
export function buildDatasetId({ trainNo, journeyDate, classCode, chartType = 1 }) {
  return `${trainNo}_${journeyDate}_${classCode}_${chartType}`;
}

/**
 * Record a train search in in-memory history (max 6, most recent first, deduplicated by trainNo).
 */
export function addSearchHistory({ trainNo, trainName, journeyDate, classCode, chartType }) {
  const filtered = store.history.filter((item) => item.trainNo !== trainNo);
  filtered.unshift({
    trainNo,
    trainName: trainName || '',
    journeyDate: journeyDate || null,
    classCode: classCode || null,
    chartType: chartType || 1,
    searchedAt: new Date().toISOString(),
  });
  store.history = filtered.slice(0, MAX_HISTORY);
  return store.history;
}

export function getSearchHistory() {
  return store.history;
}

export default store;
