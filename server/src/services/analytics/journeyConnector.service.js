/**
 * Optimized Journey Seat Connector (Beam Search):
 * Finds up to 8 optimized berth-hopping paths from fromIndex to toIndex.
 * Optimization priority:
 *   1. Maximum covered distance (km) / minimum gap
 *   2. Minimum total vestibule walk (|coachPosA - coachPosB|)
 *   3. Minimum number of berth switches
 */

export function buildSeatConnectionPlan(dataset, fromIndex, toIndex) {
  const { route, coaches } = dataset;

  // Map coachName -> position index in train (0, 1, 2, ...)
  const coachPosMap = new Map();
  coaches.forEach((c, idx) => coachPosMap.set(c.coachName, idx));

  const vacantSegments = [];
  for (const coach of coaches) {
    const coachPos = coachPosMap.get(coach.coachName) ?? 0;
    for (const berth of coach.berths) {
      if (!berth.enabled) continue;
      for (const seg of berth.segments) {
        if (seg.occupancy !== false) continue;
        if (seg.fromIndex < 0 || seg.toIndex < 0) continue;
        if (seg.toIndex <= fromIndex || seg.fromIndex >= toIndex) continue;

        vacantSegments.push({
          coachName: coach.coachName,
          coachPos,
          berthNo: berth.berthNo,
          berthCode: berth.berthCode,
          from: seg.from,
          to: seg.to,
          fromIndex: seg.fromIndex,
          toIndex: seg.toIndex,
        });
      }
    }
  }

  const totalKm = Math.max(0, route[toIndex].distance - route[fromIndex].distance);
  const BEAM_WIDTH = 12;
  const MAX_PLANS = 8;

  // State: { cur, coveredKm, gapKm, coachWalk, switches, lastCoachPos, hops, signature }
  let beam = [
    {
      cur: fromIndex,
      coveredKm: 0,
      gapKm: 0,
      coachWalk: 0,
      switches: 0,
      lastCoachPos: null,
      hops: [],
      signature: '',
    },
  ];

  const completed = [];

  while (beam.length > 0) {
    const nextBeam = [];

    for (const state of beam) {
      if (state.cur >= toIndex) {
        completed.push(state);
        continue;
      }

      const covering = vacantSegments.filter(
        (s) => s.fromIndex <= state.cur && s.toIndex > state.cur
      );

      if (covering.length > 0) {
        // Group by (coachName, effectiveToIdx) and pick best representative + count
        // Keep top candidates that maximize reach or minimize coach walk
        const candidates = covering
          .map((s) => {
            const effectiveToIdx = Math.min(toIndex, s.toIndex);
            const dist = Math.max(
              0,
              route[effectiveToIdx].distance - route[state.cur].distance
            );
            const walk =
              state.lastCoachPos === null
                ? 0
                : Math.abs(s.coachPos - state.lastCoachPos);
            return {
              ...s,
              effectiveToIdx,
              dist,
              walk,
            };
          })
          .sort(
            (a, b) =>
              a.walk - b.walk ||
              b.effectiveToIdx - a.effectiveToIdx ||
              a.coachPos - b.coachPos ||
              a.berthNo - b.berthNo
          );

        // Deduplicate by (coachName, effectiveToIdx) so beam explores diverse coaches
        const seenCoachReach = new Set();
        const diverse = [];
        for (const cand of candidates) {
          const key = `${cand.coachName}_${cand.effectiveToIdx}`;
          if (seenCoachReach.has(key)) continue;
          seenCoachReach.add(key);
          diverse.push(cand);
          if (diverse.length >= 6) break;
        }

        for (const cand of diverse) {
          const isSwitch = state.hops.some((h) => h.type === 'vacant');
          nextBeam.push({
            cur: cand.effectiveToIdx,
            coveredKm: state.coveredKm + cand.dist,
            gapKm: state.gapKm,
            coachWalk: state.coachWalk + cand.walk,
            switches: state.switches + (isSwitch ? 1 : 0),
            lastCoachPos: cand.coachPos,
            signature: `${state.signature}|${cand.coachName}-${cand.berthNo}@${cand.effectiveToIdx}`,
            hops: [
              ...state.hops,
              {
                type: 'vacant',
                coachName: cand.coachName,
                berthNo: cand.berthNo,
                berthCode: cand.berthCode,
                walkCoaches: cand.walk,
                from: route[state.cur].stationCode,
                fromName: route[state.cur].stationName,
                to: route[cand.effectiveToIdx].stationCode,
                toName: route[cand.effectiveToIdx].stationName,
                distanceKm: cand.dist,
              },
            ],
          });
        }
      } else {
        // Gap: jump to next station where any berth becomes vacant
        const nextStarts = vacantSegments
          .map((s) => s.fromIndex)
          .filter((idx) => idx > state.cur && idx < toIndex);
        const nextIdx =
          nextStarts.length > 0 ? Math.min(...nextStarts) : toIndex;
        const dist = Math.max(
          0,
          route[nextIdx].distance - route[state.cur].distance
        );

        nextBeam.push({
          cur: nextIdx,
          coveredKm: state.coveredKm,
          gapKm: state.gapKm + dist,
          coachWalk: state.coachWalk,
          switches: state.switches,
          lastCoachPos: state.lastCoachPos,
          signature: `${state.signature}|GAP@${nextIdx}`,
          hops: [
            ...state.hops,
            {
              type: 'gap',
              from: route[state.cur].stationCode,
              fromName: route[state.cur].stationName,
              to: route[nextIdx].stationCode,
              toName: route[nextIdx].stationName,
              distanceKm: dist,
            },
          ],
        });
      }
    }

    // Prune beam: prioritize coveredKm DESC, coachWalk ASC, switches ASC
    nextBeam.sort(
      (a, b) =>
        b.coveredKm - a.coveredKm ||
        a.coachWalk - b.coachWalk ||
        a.switches - b.switches ||
        b.cur - a.cur
    );

    const uniqueBeam = [];
    const seenSig = new Set();
    for (const s of nextBeam) {
      if (seenSig.has(s.signature)) continue;
      seenSig.add(s.signature);
      uniqueBeam.push(s);
      if (uniqueBeam.length >= BEAM_WIDTH) break;
    }
    beam = uniqueBeam;
  }

  completed.sort(
    (a, b) =>
      b.coveredKm - a.coveredKm ||
      a.coachWalk - b.coachWalk ||
      a.switches - b.switches
  );

  const plans = completed.slice(0, MAX_PLANS).map((p, idx) => ({
    rank: idx + 1,
    coveredKm: p.coveredKm,
    gapKm: p.gapKm,
    totalKm,
    coveragePct:
      totalKm > 0 ? Number(((p.coveredKm / totalKm) * 100).toFixed(1)) : 0,
    coachWalk: p.coachWalk,
    switches: p.switches,
    hops: p.hops,
  }));

  // Also build step-by-step all-possibilities hops
  const allPossibilities = [];
  let pCur = fromIndex;
  while (pCur < toIndex) {
    const covering = vacantSegments.filter(
      (s) => s.fromIndex <= pCur && s.toIndex > pCur
    );
    if (covering.length > 0) {
      const maxReach = Math.min(
        toIndex,
        Math.max(...covering.map((s) => s.toIndex))
      );
      const options = covering
        .map((s) => {
          const effTo = Math.min(toIndex, s.toIndex);
          return {
            coachName: s.coachName,
            berthNo: s.berthNo,
            berthCode: s.berthCode,
            fullFrom: s.from,
            fullTo: s.to,
            reachesTo: route[effTo].stationCode,
            reachesToIndex: effTo,
          };
        })
        .sort(
          (a, b) =>
            b.reachesToIndex - a.reachesToIndex ||
            a.coachName.localeCompare(b.coachName) ||
            a.berthNo - b.berthNo
        );
      allPossibilities.push({
        type: 'vacant',
        from: route[pCur].stationCode,
        fromName: route[pCur].stationName,
        to: route[maxReach].stationCode,
        toName: route[maxReach].stationName,
        distanceKm: Math.max(0, route[maxReach].distance - route[pCur].distance),
        options,
      });
      pCur = maxReach;
    } else {
      const nextStarts = vacantSegments
        .map((s) => s.fromIndex)
        .filter((idx) => idx > pCur && idx < toIndex);
      const nextIdx = nextStarts.length > 0 ? Math.min(...nextStarts) : toIndex;
      allPossibilities.push({
        type: 'gap',
        from: route[pCur].stationCode,
        fromName: route[pCur].stationName,
        to: route[nextIdx].stationCode,
        toName: route[nextIdx].stationName,
        distanceKm: Math.max(0, route[nextIdx].distance - route[pCur].distance),
        options: [],
      });
      pCur = nextIdx;
    }
  }

  return {
    from: route[fromIndex].stationCode,
    to: route[toIndex].stationCode,
    totalKm,
    plans,
    allPossibilities,
  };
}
