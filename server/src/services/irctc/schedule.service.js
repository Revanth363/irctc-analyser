import irctcClient from './irctcClient.js';
import store from '../../config/cache.js';

/**
 * Fetch train schedule & route from IRCTC.
 * Preserves array order of stationList (never relies on stnSerialNumber).
 */
export async function getTrainSchedule(trainNo) {
  if (store.schedules.has(trainNo)) {
    return store.schedules.get(trainNo);
  }

  const { data } = await irctcClient.get(
    `/eticketing/protected/mapps1/trnscheduleenquiry/${encodeURIComponent(trainNo)}`,
    {
      headers: {
        greq: String(Date.now()),
        bmirak: 'webbm',
      },
    }
  );

  const stationList = Array.isArray(data?.stationList) ? data.stationList : [];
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

  const normalized = {
    trainNumber: data?.trainNumber || trainNo,
    trainName: data?.trainName || '',
    stationFrom: data?.stationFrom || route[0]?.stationCode || '',
    stationTo: data?.stationTo || route[route.length - 1]?.stationCode || '',
    duration: data?.duration || '',
    route,
    raw: data,
  };

  store.schedules.set(trainNo, normalized);
  return normalized;
}
