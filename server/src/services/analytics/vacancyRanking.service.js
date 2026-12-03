/**
 * Rank longest contiguous vacant berth intervals by distance (km).
 * Optionally filter to intervals that cover a requested [fromIndex, toIndex) stretch.
 */

export function rankVacantIntervals(dataset, { fromIndex = null, toIndex = null, limit = 25 } = {}) {
  const results = [];

  for (const coach of dataset.coaches) {
    for (const berth of coach.berths) {
      if (!berth.enabled) continue;
      for (const seg of berth.segments) {
        if (seg.occupancy !== false) continue;
        if (seg.fromIndex < 0 || seg.toIndex < 0) continue;

        if (fromIndex !== null && toIndex !== null) {
          // Must cover the entire requested stretch
          if (!(seg.fromIndex <= fromIndex && seg.toIndex >= toIndex)) continue;
        }

        results.push({
          coachName: coach.coachName,
          berthNo: berth.berthNo,
          berthCode: berth.berthCode,
          from: seg.from,
          to: seg.to,
          fromIndex: seg.fromIndex,
          toIndex: seg.toIndex,
          stationsCount: seg.toIndex - seg.fromIndex,
          distanceKm: seg.distanceKm,
          splitNo: seg.splitNo,
        });
      }
    }
  }

  results.sort((a, b) => b.distanceKm - a.distanceKm || b.stationsCount - a.stationsCount);
  return results.slice(0, limit);
}
