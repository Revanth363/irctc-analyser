/**
 * Normalize raw IRCTC responses into a unified route-indexed dataset.
 */

export function buildStationIndexMap(route) {
  const map = new Map();
  for (const stn of route) {
    map.set(stn.stationCode, stn);
  }
  return map;
}

export function normalizeCoachData(coachName, classCode, rawCoachComp, stationMap) {
  const bdd = Array.isArray(rawCoachComp?.bdd) ? rawCoachComp.bdd : [];
  const berths = bdd.map((b) => {
    const bsd = Array.isArray(b.bsd) ? b.bsd : [];
    const segments = bsd.map((seg) => {
      const fromStn = stationMap.get(seg.from);
      const toStn = stationMap.get(seg.to);
      const fromIndex = fromStn ? fromStn.index : -1;
      const toIndex = toStn ? toStn.index : -1;
      const distanceKm =
        fromStn && toStn ? Math.max(0, toStn.distance - fromStn.distance) : 0;

      return {
        splitNo: seg.splitNo,
        from: seg.from,
        to: seg.to,
        fromIndex,
        toIndex,
        distanceKm,
        quota: seg.quota || null,
        occupancy: Boolean(seg.occupancy),
      };
    });

    return {
      berthNo: Number(b.berthNo),
      berthCode: (b.berthCode || '').trim(),
      cabinCoupeNameNo: b.cabinCoupeNameNo || '',
      from: b.from,
      to: b.to,
      enabled: Boolean(b.enable),
      segments,
    };
  });

  return {
    coachName,
    classCode,
    totalBerths: berths.length,
    berths,
  };
}

export function normalizeVacancyRecords(rawVacant, stationMap) {
  const vbd = Array.isArray(rawVacant?.vbd) ? rawVacant.vbd : [];
  return vbd.map((r) => {
    const fromStn = stationMap.get(r.from);
    const toStn = stationMap.get(r.to);
    const fromIndex = fromStn ? fromStn.index : -1;
    const toIndex = toStn ? toStn.index : -1;
    const distanceKm =
      fromStn && toStn ? Math.max(0, toStn.distance - fromStn.distance) : 0;

    return {
      coachName: r.coachName,
      berthNumber: Number(r.berthNumber),
      berthCode: (r.berthCode || '').trim(),
      from: r.from,
      to: r.to,
      fromIndex,
      toIndex,
      distanceKm,
      splitNo: r.splitNo,
    };
  });
}
