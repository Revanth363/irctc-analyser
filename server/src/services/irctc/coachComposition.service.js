import irctcClient from './irctcClient.js';

export async function getCoachComposition({
  trainNo,
  boardingStation,
  remoteStation,
  trainSourceStation,
  jDate,
  coach,
  cls,
}) {
  const { data } = await irctcClient.post(
    '/online-charts/api/coachComposition',
    {
      trainNo,
      boardingStation,
      remoteStation,
      trainSourceStation,
      jDate,
      coach,
      cls,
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
