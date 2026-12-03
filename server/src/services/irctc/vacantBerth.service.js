import irctcClient from './irctcClient.js';

export async function getVacantBerths({
  trainNo,
  boardingStation,
  remoteStation,
  trainSourceStation,
  chartType = 1,
  cls,
  jDate,
}) {
  const { data } = await irctcClient.post(
    '/online-charts/api/vacantBerth',
    {
      trainNo,
      boardingStation,
      remoteStation,
      trainSourceStation,
      chartType,
      cls,
      jDate,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    }
  );
  return data;
}
