/**
 * Compute berth and coach occupancy for a selected [fromIndex, toIndex) stretch.
 */

export function getBerthStretchStatus(berth, fromIndex, toIndex) {
  if (!berth.enabled) return 'disabled';
  if (!berth.segments || berth.segments.length === 0) return 'unknown';

  // Find segments overlapping [fromIndex, toIndex)
  const overlapping = berth.segments.filter(
    (seg) => seg.fromIndex >= 0 && seg.toIndex >= 0 && seg.fromIndex < toIndex && seg.toIndex > fromIndex
  );

  if (overlapping.length === 0) return 'unknown';

  const hasOccupied = overlapping.some((s) => s.occupancy === true);
  const hasVacant = overlapping.some((s) => s.occupancy === false);

  if (hasOccupied && hasVacant) return 'partial';
  if (hasOccupied) return 'occupied';
  return 'vacant';
}

export function computeCoachSummary(coach, fromIndex, toIndex) {
  let vacant = 0;
  let occupied = 0;
  let partial = 0;
  let disabled = 0;

  const berthsWithStatus = coach.berths.map((b) => {
    const status = getBerthStretchStatus(b, fromIndex, toIndex);
    if (status === 'vacant') vacant++;
    else if (status === 'occupied') occupied++;
    else if (status === 'partial') partial++;
    else if (status === 'disabled') disabled++;

    return {
      berthNo: b.berthNo,
      berthCode: b.berthCode,
      cabinCoupeNameNo: b.cabinCoupeNameNo,
      enabled: b.enabled,
      status,
    };
  });

  const activeTotal = coach.totalBerths - disabled;
  const occupancyPct =
    activeTotal > 0 ? Number((((occupied + partial) / activeTotal) * 100).toFixed(1)) : 0;

  return {
    coachName: coach.coachName,
    classCode: coach.classCode,
    totalBerths: coach.totalBerths,
    vacant,
    occupied,
    partial,
    disabled,
    occupancyPct,
    berths: berthsWithStatus,
  };
}
