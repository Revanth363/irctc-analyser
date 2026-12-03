/**
 * Compute route-segment occupancy, vacancy, and berth In/Out transitions
 * across consecutive stations [i, i+1).
 * Uses unique physical berth keys `${coachName}-${berthNo}` to prevent double-counting.
 */

export function computeRouteOccupancy(dataset) {
  const { route, coaches } = dataset;
  const segments = [];
  let prevOccupiedSet = new Set();

  for (let i = 0; i < route.length - 1; i++) {
    const fromStn = route[i];
    const toStn = route[i + 1];

    const vacantSet = new Set();
    const occupiedSet = new Set();
    let totalEnabledBerths = 0;

    for (const coach of coaches) {
      for (const berth of coach.berths) {
        if (!berth.enabled) continue;
        totalEnabledBerths++;
        const key = `${coach.coachName}-${berth.berthNo}`;

        const legSeg = berth.segments.find(
          (s) => s.fromIndex <= i && s.toIndex >= i + 1
        );
        if (legSeg) {
          if (legSeg.occupancy) {
            occupiedSet.add(key);
          } else {
            vacantSet.add(key);
          }
        }
      }
    }

    // Berth-level In (newly occupied at station i) and Out (freed at station i)
    let berthsIn = 0;
    let berthsOut = 0;
    for (const key of occupiedSet) {
      if (!prevOccupiedSet.has(key)) berthsIn++;
    }
    for (const key of prevOccupiedSet) {
      if (!occupiedSet.has(key)) berthsOut++;
    }
    prevOccupiedSet = occupiedSet;

    const vacantCount = vacantSet.size;
    const occupiedCount = occupiedSet.size;
    const occupancyPct =
      totalEnabledBerths > 0
        ? Number(((occupiedCount / totalEnabledBerths) * 100).toFixed(1))
        : 0;

    segments.push({
      legIndex: i,
      from: fromStn.stationCode,
      fromName: fromStn.stationName,
      to: toStn.stationCode,
      toName: toStn.stationName,
      departureTime: fromStn.departureTime,
      arrivalTime: toStn.arrivalTime,
      distanceKm: Math.max(0, toStn.distance - fromStn.distance),
      cumulativeDistanceKm: fromStn.distance,
      totalBerths: totalEnabledBerths,
      berthsIn,
      berthsOut,
      vacantBerths: vacantCount,
      occupiedBerths: occupiedCount,
      occupancyPct,
    });
  }

  // Final destination station: all remaining occupied berths alight here so Total In === Total Out
  if (route.length > 0) {
    const lastStn = route[route.length - 1];
    segments.push({
      legIndex: route.length - 1,
      from: lastStn.stationCode,
      fromName: lastStn.stationName,
      to: lastStn.stationCode,
      toName: lastStn.stationName,
      departureTime: lastStn.arrivalTime || '—',
      arrivalTime: lastStn.arrivalTime,
      distanceKm: 0,
      cumulativeDistanceKm: lastStn.distance,
      totalBerths: prevOccupiedSet.size,
      berthsIn: 0,
      berthsOut: prevOccupiedSet.size,
      vacantBerths: 0,
      occupiedBerths: 0,
      occupancyPct: 0,
    });
  }

  return segments;
}
