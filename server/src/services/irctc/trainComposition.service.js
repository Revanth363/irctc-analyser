import irctcClient from './irctcClient.js';

export async function getTrainComposition({ trainNo, jDate, boardingStation }) {
  const { data } = await irctcClient.post(
    '/online-charts/api/trainComposition',
    {
      trainNo,
      jDate,
      boardingStation,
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
