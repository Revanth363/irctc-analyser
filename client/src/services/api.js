import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
});

export async function searchTrains(q) {
  const { data } = await api.get('/trains/search', { params: { q } });
  return data.trains || [];
}

export async function getSearchHistory() {
  const { data } = await api.get('/trains/history');
  return data.history || [];
}

export async function fetchAnalysis(payload) {
  const { data } = await api.post('/analysis/fetch', payload);
  return data;
}

export async function getCoaches(datasetId, fromStation, toStation) {
  const { data } = await api.get(`/analysis/${datasetId}/coaches`, {
    params: { fromStation, toStation },
  });
  return data;
}

export async function getBerthLifecycle(datasetId, coachName, berthNo) {
  const { data } = await api.get(
    `/analysis/${datasetId}/berths/${encodeURIComponent(coachName)}/${berthNo}`
  );
  return data;
}

export async function getRouteOccupancy(datasetId) {
  const { data } = await api.get(`/analysis/${datasetId}/route-occupancy`);
  return data.segments || [];
}

export async function getVacancyRanking(datasetId, fromStation, toStation) {
  const { data } = await api.get(`/analysis/${datasetId}/vacancy-ranking`, {
    params: { fromStation, toStation, limit: 15 },
  });
  return data.rankings || [];
}

export async function getSeatConnection(datasetId, fromStation, toStation) {
  const { data } = await api.get(`/analysis/${datasetId}/connect-seats`, {
    params: { fromStation, toStation },
  });
  return data;
}
