import React, { useEffect, useState } from 'react';
import {
  Train,
  BarChart3,
  LayoutGrid,
  History,
  ArrowLeftRight,
  Search,
  Trophy,
  BedDouble,
  MapPin,
  ChevronLeft,
  ChevronRight,
  GitBranch,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  searchTrains,
  getSearchHistory,
  fetchAnalysis,
  getCoaches,
  getBerthLifecycle,
  getRouteOccupancy,
  getVacancyRanking,
  getSeatConnection,
} from './services/api';

const CLASSES = ['1A', '2A', '3A', 'SL'];

function formatBerthCode(code) {
  const map = { L: 'LB', M: 'MB', U: 'UB', R: 'SL', P: 'SU' };
  return map[code] || code || '—';
}

function groupIntoBays(berths) {
  const sorted = [...berths].sort((a, b) => a.berthNo - b.berthNo);
  const bays = [];
  for (let i = 0; i < sorted.length; i += 8) {
    const chunk = sorted.slice(i, i + 8);
    bays.push({
      bayNo: Math.floor(i / 8) + 1,
      main: chunk.slice(0, 6),
      side: chunk.slice(6, 8),
    });
  }
  return bays;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [query, setQuery] = useState('12656');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [trainNo, setTrainNo] = useState('12656');
  const [journeyDate, setJourneyDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [classCode, setClassCode] = useState('3A');
  const [chartType, setChartType] = useState(1);

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [datasetId, setDatasetId] = useState(null);
  const [overview, setOverview] = useState(null);
  const [fromStation, setFromStation] = useState('');
  const [toStation, setToStation] = useState('');

  const [coaches, setCoaches] = useState([]);
  const [coachOffset, setCoachOffset] = useState(0);
  const [selectedCoach, setSelectedCoach] = useState('');
  const [selectedBerth, setSelectedBerth] = useState(null);
  const [routeSegments, setRouteSegments] = useState([]);
  const [rankings, setRankings] = useState([]);
  const [seatPlan, setSeatPlan] = useState(null);

  useEffect(() => {
    getSearchHistory()
      .then(setHistory)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length >= 2 && showSuggestions) {
        searchTrains(query)
          .then(setSuggestions)
          .catch(() => setSuggestions([]));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, showSuggestions]);

  async function handleAnalyze(overrideTrainNo) {
    const targetTrain = overrideTrainNo || trainNo;
    if (!targetTrain) return;

    setLoading(true);
    setError('');
    setSelectedBerth(null);
    try {
      const res = await fetchAnalysis({
        trainNo: targetTrain,
        journeyDate,
        classCode,
        chartType,
      });

      setDatasetId(res.datasetId);
      setOverview(res.overview);

      const route = res.overview.route || [];
      const defaultFrom = route[0]?.stationCode || '';
      const defaultTo = route[route.length - 1]?.stationCode || '';
      setFromStation(defaultFrom);
      setToStation(defaultTo);

      const [coachRes, routeRes, rankRes, planRes, histRes] = await Promise.all([
        getCoaches(res.datasetId, defaultFrom, defaultTo),
        getRouteOccupancy(res.datasetId),
        getVacancyRanking(res.datasetId, defaultFrom, defaultTo),
        getSeatConnection(res.datasetId, defaultFrom, defaultTo),
        getSearchHistory(),
      ]);

      setCoaches(coachRes.coaches || []);
      setCoachOffset(0);
      setSelectedCoach(coachRes.coaches?.[0]?.coachName || '');
      setRouteSegments(routeRes);
      setRankings(rankRes);
      setSeatPlan(planRes);
      setHistory(histRes);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.message ||
          'Failed to fetch chart data from IRCTC'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleStretchChange(newFrom, newTo) {
    setFromStation(newFrom);
    setToStation(newTo);
    if (!datasetId) return;

    try {
      const [coachRes, rankRes, planRes] = await Promise.all([
        getCoaches(datasetId, newFrom, newTo),
        getVacancyRanking(datasetId, newFrom, newTo),
        getSeatConnection(datasetId, newFrom, newTo),
      ]);
      setCoaches(coachRes.coaches || []);
      setRankings(rankRes);
      setSeatPlan(planRes);
    } catch {
      // ignore transient errors
    }
  }

  async function handleBerthClick(coachName, berthNo) {
    if (!datasetId) return;
    try {
      const data = await getBerthLifecycle(datasetId, coachName, berthNo);
      setSelectedBerth(data);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Could not load berth lifecycle (try clicking Analyze again if server restarted).'
      );
    }
  }

  const activeCoachObj = coaches.find((c) => c.coachName === selectedCoach);
  const totalVacantForStretch = coaches.reduce((s, c) => s + c.vacant, 0);
  const totalBerthsForStretch = coaches.reduce((s, c) => s + c.totalBerths, 0);
  const peakSegment = routeSegments.reduce(
    (best, seg) => (seg.occupancyPct > (best?.occupancyPct || 0) ? seg : best),
    null
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand" style={{ justifyContent: 'center' }}>
          <img
            src="/analyser.png"
            alt="IRCTC Analyser"
            style={{ width: '100%', maxWidth: 160, height: 'auto', objectFit: 'contain', borderRadius: 8 }}
          />
        </div>

        <nav className="nav-list">
          <button
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutGrid size={17} /> Dashboard
          </button>
          <button
            className={`nav-item ${activeTab === 'insights' ? 'active' : ''}`}
            onClick={() => setActiveTab('insights')}
          >
            <Trophy size={17} /> Vacancy Insights
          </button>
          <button
            className={`nav-item ${activeTab === 'flow' ? 'active' : ''}`}
            onClick={() => setActiveTab('flow')}
          >
            <BarChart3 size={17} /> Route Flow
          </button>
          <button
            className={`nav-item ${activeTab === 'connector' ? 'active' : ''}`}
            onClick={() => setActiveTab('connector')}
          >
            <GitBranch size={17} /> Seat Connector
          </button>
          <button
            className={`nav-item ${activeTab === 'possibilities' ? 'active' : ''}`}
            onClick={() => setActiveTab('possibilities')}
          >
            <LayoutGrid size={17} /> All Possibilities
          </button>
        </nav>
      </aside>

      <main className="main-area">
        <div className="mobile-logo-header">
          <img
            src="/analyser.png"
            alt="IRCTC Analyser"
            style={{ height: 96, width: 'auto', objectFit: 'contain' }}
          />
        </div>

        <div
          className="desktop-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            marginBottom: 2,
          }}
        >
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700 }}>Train Chart Analysis</h1>
            <p style={{ fontSize: 13, color: '#64748b' }}>
              Analyze train charts, berth availability, and station-wise occupancy in real time.
            </p>
          </div>
          <img
            src="/train.png"
            alt="Train"
            style={{
              flex: 1,
              height: 96,
              maxWidth: '100%',
              objectFit: 'cover',
              objectPosition: 'right center',
              borderRadius: 8,
            }}
          />
        </div>

        {/* Mobile Navigation */}
        <div className="mobile-nav">
          <button
            className={`class-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            Dashboard
          </button>
          <button
            className={`class-tab ${activeTab === 'insights' ? 'active' : ''}`}
            onClick={() => setActiveTab('insights')}
          >
            Vacancy Insights
          </button>
          <button
            className={`class-tab ${activeTab === 'flow' ? 'active' : ''}`}
            onClick={() => setActiveTab('flow')}
          >
            Route Flow
          </button>
          <button
            className={`class-tab ${activeTab === 'connector' ? 'active' : ''}`}
            onClick={() => setActiveTab('connector')}
          >
            Seat Connector
          </button>
          <button
            className={`class-tab ${activeTab === 'possibilities' ? 'active' : ''}`}
            onClick={() => setActiveTab('possibilities')}
          >
            All Possibilities
          </button>
        </div>

        {/* Top Control Bar */}
        <section className="card">
          <div className="top-bar">
            <div className="search-wrap">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Search size={16} color="#64748b" />
                <input
                  className="input"
                  style={{ width: '100%' }}
                  placeholder="Search train number or name (e.g. 12656)..."
                  value={query}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setTrainNo(e.target.value.split(' ')[0]);
                    setShowSuggestions(true);
                  }}
                />
              </div>
              {showSuggestions && suggestions.length > 0 && (
                <div className="autocomplete-list">
                  {suggestions.map((t) => (
                    <div
                      key={t.trainNumber}
                      className="autocomplete-item"
                      onClick={() => {
                        setTrainNo(t.trainNumber);
                        setQuery(t.label);
                        setShowSuggestions(false);
                      }}
                    >
                      <strong className="mono">{t.trainNumber}</strong> - {t.trainName}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="date-class-row">
              <input
                type="date"
                className="input date-input"
                value={journeyDate}
                onChange={(e) => setJourneyDate(e.target.value)}
              />

              <div className="class-tabs">
                {CLASSES.map((cls) => (
                  <button
                    key={cls}
                    className={`class-tab ${classCode === cls ? 'active' : ''}`}
                    onClick={() => setClassCode(cls)}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>

            <button
              className="btn btn-primary analyze-btn"
              disabled={loading}
              onClick={() => handleAnalyze()}
            >
              {loading ? 'Fetching...' : 'Analyze'}
            </button>
          </div>

          {/* 6-Train In-Memory History */}
          {history.length > 0 && (
            <div className="history-strip" style={{ marginTop: 12 }}>
              <History size={14} />
              <span>Recent:</span>
              {history.map((h) => (
                <button
                  key={h.trainNo}
                  className="history-chip mono"
                  onClick={() => {
                    setTrainNo(h.trainNo);
                    setQuery(
                      h.trainName ? `${h.trainNo} - ${h.trainName}` : h.trainNo
                    );
                    setShowSuggestions(false);
                    handleAnalyze(h.trainNo);
                  }}
                >
                  {h.trainNo} {h.trainName ? `· ${h.trainName}` : ''}
                </button>
              ))}
            </div>
          )}
        </section>

        {error && <div className="error-banner">{error}</div>}

        {overview && (
          <>
            {/* Train Header & Stretch Simulator */}
            <section
              className="card"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <div>
                <h2 style={{ fontSize: 15, fontWeight: 700 }}>
                  <span className="mono">{overview.trainNo}</span> - {overview.trainName}
                </h2>
                <p style={{ fontSize: 12, color: '#64748b' }}>
                  {overview.sourceStation} → {overview.destinationStation}
                </p>
              </div>

              <div className="stretch-selector" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <select
                  className="select mono"
                  value={fromStation}
                  onChange={(e) => handleStretchChange(e.target.value, toStation)}
                >
                  {overview.route.map((s) => (
                    <option key={s.stationCode} value={s.stationCode}>
                      {s.stationCode} - {s.stationName}
                    </option>
                  ))}
                </select>
                <button
                  className="btn"
                  title="Swap stations"
                  onClick={() => handleStretchChange(toStation, fromStation)}
                >
                  <ArrowLeftRight size={15} />
                </button>
                <select
                  className="select mono"
                  value={toStation}
                  onChange={(e) => handleStretchChange(fromStation, e.target.value)}
                >
                  {overview.route.map((s) => (
                    <option key={s.stationCode} value={s.stationCode}>
                      {s.stationCode} - {s.stationName}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* KPI Strip */}
            <section className="kpi-grid">
              <div className="kpi-card blue">
                <div className="kpi-icon">
                  <BedDouble size={20} />
                </div>
                <div>
                  <div className="kpi-label">Total Berths ({overview.classCode})</div>
                  <div className="kpi-value mono">{totalBerthsForStretch}</div>
                </div>
              </div>
              <div className="kpi-card green">
                <div className="kpi-icon">
                  <BedDouble size={20} />
                </div>
                <div>
                  <div className="kpi-label">
                    Vacant ({fromStation} → {toStation})
                  </div>
                  <div className="kpi-value mono" style={{ color: '#15803d' }}>
                    {totalVacantForStretch}
                  </div>
                </div>
              </div>
              <div className="kpi-card purple">
                <div className="kpi-icon">
                  <BarChart3 size={20} />
                </div>
                <div>
                  <div className="kpi-label">Peak Segment Occupancy</div>
                  <div className="kpi-value mono" style={{ color: '#6d28d9' }}>
                    {peakSegment ? `${peakSegment.occupancyPct}%` : '—'}
                  </div>
                  {peakSegment && (
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      {peakSegment.fromName} ({peakSegment.from}) → {peakSegment.toName} ({peakSegment.to})
                    </div>
                  )}
                </div>
              </div>
              <div className="kpi-card amber">
                <div className="kpi-icon">
                  <MapPin size={20} />
                </div>
                <div>
                  <div className="kpi-label">Route Stations</div>
                  <div className="kpi-value mono">{overview.route.length}</div>
                </div>
              </div>
            </section>

            {activeTab === 'dashboard' && (
              <div className="dashboard-grid">
                <div>
                {/* Station-wise Route Occupancy */}
                <section className="card">
                  <div className="section-header">
                    <span className="section-title">Station-wise Occupancy</span>
                    <span style={{ fontSize: 12, color: '#64748b' }}>
                      {routeSegments.length} legs
                    </span>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Station</th>
                          <th>Dist</th>
                          <th>Cum.</th>
                          <th>Dep</th>
                          <th>+In</th>
                          <th>-Out</th>
                          <th>Occupied</th>
                          <th>Vacant</th>
                          <th>Occ. %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {routeSegments.map((seg) => (
                          <tr key={seg.legIndex}>
                            <td className="mono">{seg.legIndex + 1}</td>
                            <td>
                              {seg.fromName} (<span className="mono">{seg.from}</span>)
                            </td>
                            <td className="mono">{seg.distanceKm} km</td>
                            <td className="mono">{seg.cumulativeDistanceKm ?? 0} km</td>
                            <td className="mono">{seg.departureTime || '—'}</td>
                            <td className="mono" style={{ color: '#15803d' }}>
                              +{seg.berthsIn ?? 0}
                            </td>
                            <td className="mono" style={{ color: '#b91c1c' }}>
                              -{seg.berthsOut ?? 0}
                            </td>
                            <td className="mono">{seg.occupiedBerths}</td>
                            <td className="mono" style={{ color: '#15803d' }}>
                              {seg.vacantBerths}
                            </td>
                            <td>
                              <div className="progress-track">
                                <div
                                  className="progress-fill"
                                  style={{ width: `${seg.occupancyPct}%` }}
                                />
                              </div>
                              <span className="mono">{seg.occupancyPct}%</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Coach Comparison */}
                <section className="card" style={{ marginTop: 16 }}>
                  <div className="section-header">
                    <span className="section-title">
                      Coach Comparison ({fromStation} → {toStation})
                    </span>
                    <span style={{ fontSize: 12, color: '#64748b' }}>
                      {coaches.length} coaches
                    </span>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Coach</th>
                          <th>Total</th>
                          <th>Vacant</th>
                          <th>Occupied</th>
                          <th>Partial</th>
                          <th>Occ. %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {coaches.map((c) => (
                          <tr key={c.coachName}>
                            <td className="mono" style={{ fontWeight: 700 }}>
                              {c.coachName}
                            </td>
                            <td className="mono">{c.totalBerths}</td>
                            <td className="mono" style={{ color: '#15803d', fontWeight: 600 }}>
                              {c.vacant}
                            </td>
                            <td className="mono" style={{ color: '#b91c1c' }}>
                              {c.occupied}
                            </td>
                            <td className="mono" style={{ color: '#b45309' }}>
                              {c.partial}
                            </td>
                            <td>
                              <div className="progress-track">
                                <div
                                  className="progress-fill"
                                  style={{ width: `${c.occupancyPct}%` }}
                                />
                              </div>
                              <span className="mono">{c.occupancyPct}%</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                </div>

                {/* Coach-wise Small-Box Berth Grid */}
                <section className="card">
                  <div className="section-header">
                    <span className="section-title">Coach Layout</span>
                    <span style={{ fontSize: 12, color: '#64748b' }}>
                      Click any berth for lifecycle
                    </span>
                  </div>

                  <div className="coach-pills" style={{ alignItems: 'center' }}>
                    <button
                      className="btn"
                      style={{ padding: '6px 8px' }}
                      disabled={coachOffset === 0}
                      onClick={() => setCoachOffset((o) => Math.max(0, o - 1))}
                      title="Previous coaches"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {coaches.slice(coachOffset, coachOffset + 4).map((c) => (
                      <button
                        key={c.coachName}
                        className={`coach-pill ${
                          selectedCoach === c.coachName ? 'active' : ''
                        }`}
                        onClick={() => {
                          setSelectedCoach(c.coachName);
                          setSelectedBerth(null);
                        }}
                      >
                        <div className="mono" style={{ fontWeight: 700 }}>
                          {c.coachName}
                        </div>
                        <div style={{ fontSize: 11 }}>{c.vacant} vac</div>
                      </button>
                    ))}
                    <button
                      className="btn"
                      style={{ padding: '6px 8px' }}
                      disabled={coachOffset + 4 >= coaches.length}
                      onClick={() =>
                        setCoachOffset((o) =>
                          Math.min(Math.max(0, coaches.length - 4), o + 1)
                        )
                      }
                      title="Next coaches"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>

                  <div className="legend">
                    <span>
                      <span className="legend-dot" style={{ background: '#86efac' }} />
                      Vacant
                    </span>
                    <span>
                      <span className="legend-dot" style={{ background: '#fca5a5' }} />
                      Occupied
                    </span>
                    <span>
                      <span className="legend-dot" style={{ background: '#fcd34d' }} />
                      Partial
                    </span>
                    <span>
                      <span className="legend-dot" style={{ background: '#cbd5e1' }} />
                      Disabled
                    </span>
                  </div>

                  {activeCoachObj && activeCoachObj.berths.length === 72 && (
                    <div className="coach-shell">
                      {groupIntoBays(activeCoachObj.berths).map((bay) => (
                        <div key={bay.bayNo} className="bay-row">
                          <div className="main-bay">
                            {bay.main.map((b) => (
                              <button
                                key={b.berthNo}
                                className={`berth-box ${b.status} ${
                                  selectedBerth?.berthNo === b.berthNo ? 'selected' : ''
                                }`}
                                title={`${activeCoachObj.coachName}-${b.berthNo} (${formatBerthCode(b.berthCode)}) · ${b.status}`}
                                onClick={() =>
                                  handleBerthClick(activeCoachObj.coachName, b.berthNo)
                                }
                              >
                                <div className="mono">{b.berthNo}</div>
                                <div style={{ fontSize: 10, opacity: 0.85 }}>
                                  {formatBerthCode(b.berthCode)}
                                </div>
                              </button>
                            ))}
                          </div>
                          <div className="aisle-gap" />
                          <div className="side-bay">
                            {bay.side.map((b) => (
                              <button
                                key={b.berthNo}
                                className={`berth-box ${b.status} ${
                                  selectedBerth?.berthNo === b.berthNo ? 'selected' : ''
                                }`}
                                title={`${activeCoachObj.coachName}-${b.berthNo} (${formatBerthCode(b.berthCode)}) · ${b.status}`}
                                onClick={() =>
                                  handleBerthClick(activeCoachObj.coachName, b.berthNo)
                                }
                              >
                                <div className="mono">{b.berthNo}</div>
                                <div style={{ fontSize: 10, opacity: 0.85 }}>
                                  {formatBerthCode(b.berthCode)}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeCoachObj && activeCoachObj.berths.length !== 72 && (
                    <div className="berth-grid">
                      {activeCoachObj.berths.map((b) => (
                        <button
                          key={b.berthNo}
                          className={`berth-box ${b.status} ${
                            selectedBerth?.berthNo === b.berthNo ? 'selected' : ''
                          }`}
                          title={`${activeCoachObj.coachName}-${b.berthNo} (${formatBerthCode(b.berthCode)}) · ${b.status}`}
                          onClick={() =>
                            handleBerthClick(activeCoachObj.coachName, b.berthNo)
                          }
                        >
                          <div className="mono">{b.berthNo}</div>
                          <div style={{ fontSize: 10, opacity: 0.85 }}>
                            {formatBerthCode(b.berthCode)}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedBerth && (
                    <div
                      style={{
                        marginTop: 16,
                        paddingTop: 14,
                        borderTop: '1px solid #e2e8f0',
                      }}
                    >
                      <div className="section-header" style={{ marginBottom: 6 }}>
                        <span className="section-title mono">
                          {selectedBerth.coachName} - Berth {selectedBerth.berthNo} (
                          {selectedBerth.berthCode || '-'})
                        </span>
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                          Cabin {selectedBerth.cabinCoupeNameNo || '—'}
                        </span>
                      </div>

                      <div className="segment-bar">
                        {selectedBerth.segments.map((seg, idx) => (
                          <div
                            key={idx}
                            title={`${seg.from} → ${seg.to}: ${
                              seg.occupancy ? 'Occupied' : 'Vacant'
                            }`}
                            style={{
                              flex: Math.max(1, seg.distanceKm || 1),
                              background: seg.occupancy ? '#ef4444' : '#22c55e',
                            }}
                          />
                        ))}
                      </div>

                      <table>
                        <thead>
                          <tr>
                            <th>Split</th>
                            <th>From → To</th>
                            <th>Distance</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedBerth.segments.map((seg, idx) => (
                            <tr key={idx}>
                              <td className="mono">{seg.splitNo}</td>
                              <td className="mono">
                                {seg.from} → {seg.to}
                              </td>
                              <td className="mono">{seg.distanceKm} km</td>
                              <td
                                style={{
                                  color: seg.occupancy ? '#b91c1c' : '#15803d',
                                  fontWeight: 600,
                                }}
                              >
                                {seg.occupancy ? 'Occupied' : 'Vacant'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'flow' && (
              <section className="card">
                <div className="section-header">
                  <span className="section-title">
                    Route Occupancy % ({overview.sourceStation} →{' '}
                    {overview.destinationStation})
                  </span>
                </div>
                <div style={{ width: '100%', height: 320 }}>
                  <ResponsiveContainer>
                    <AreaChart data={routeSegments}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="from" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="occupancyPct"
                        name="Occupancy %"
                        stroke="#2563eb"
                        fill="#dbeafe"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            {activeTab === 'insights' && (
              <section className="card">
                <div className="section-header">
                  <span className="section-title">
                    Vacancy Intelligence — Longest Vacant Segments ({fromStation} →{' '}
                    {toStation})
                  </span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Coach & Berth</th>
                        <th>From → To</th>
                        <th>Stations</th>
                        <th>Distance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankings.map((r, idx) => (
                        <tr key={`${r.coachName}-${r.berthNo}-${r.splitNo}-${idx}`}>
                          <td className="mono">{idx + 1}</td>
                          <td className="mono">
                            {r.coachName} - {r.berthNo} ({formatBerthCode(r.berthCode)})
                          </td>
                          <td className="mono">
                            {r.from} → {r.to}
                          </td>
                          <td className="mono">{r.stationsCount}</td>
                          <td className="mono">{r.distanceKm} km</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
            {activeTab === 'connector' && seatPlan && (
              <section className="card">
                <div className="section-header" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <span className="section-title">
                    Seat Connector ({seatPlan.from} → {seatPlan.to})
                  </span>
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    Top {seatPlan.plans?.length || 0} optimized paths · Total: {seatPlan.totalKm} km
                  </span>
                </div>

                {(!seatPlan.plans || seatPlan.plans.length === 0) && (
                  <p style={{ fontSize: 13, color: '#64748b' }}>
                    No vacant berth connections found for this stretch.
                  </p>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {(seatPlan.plans || []).map((plan) => (
                    <div
                      key={plan.rank}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: 10,
                        padding: 12,
                        background: '#f8fafc',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 6,
                          marginBottom: 8,
                          fontSize: 13,
                        }}
                      >
                        <strong>Option #{plan.rank}</strong>
                        <span style={{ fontSize: 12, color: '#475569' }}>
                          Covered: <strong>{plan.coveredKm} km</strong> ({plan.coveragePct}%) ·
                          Switches: <strong>{plan.switches}</strong> ·
                          Vestibule walk: <strong>{plan.coachWalk} coaches</strong>
                          {plan.gapKm > 0 ? ` · Gap: ${plan.gapKm} km` : ''}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {plan.hops.map((hop, hIdx) => (
                          <div
                            key={hIdx}
                            style={{
                              border: '1px solid',
                              borderColor: hop.type === 'vacant' ? '#86efac' : '#fca5a5',
                              background: hop.type === 'vacant' ? '#f0fdf4' : '#fef2f2',
                              borderRadius: 8,
                              padding: '6px 10px',
                              fontSize: 12,
                            }}
                          >
                            {hop.type === 'vacant' ? (
                              <>
                                <div>
                                  <strong>{hop.coachName}-{hop.berthNo}</strong> ({formatBerthCode(hop.berthCode)})
                                  {hop.walkCoaches > 0 && (
                                    <span style={{ color: '#64748b', marginLeft: 4 }}>
                                      (+{hop.walkCoaches} coach)
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11, color: '#475569' }}>
                                  {hop.from} → {hop.to} ({hop.distanceKm} km)
                                </div>
                              </>
                            ) : (
                              <>
                                <div style={{ color: '#b91c1c', fontWeight: 600 }}>Gap (No seat)</div>
                                <div style={{ fontSize: 11, color: '#b91c1c' }}>
                                  {hop.from} → {hop.to} ({hop.distanceKm} km)
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeTab === 'possibilities' && seatPlan && (
              <section className="card">
                <div className="section-header" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <span className="section-title">
                    All Possibilities ({seatPlan.from} → {seatPlan.to})
                  </span>
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    Every available berth at each hop
                  </span>
                </div>
                {(!seatPlan.allPossibilities || seatPlan.allPossibilities.length === 0) && (
                  <p style={{ fontSize: 13, color: '#64748b' }}>
                    No vacant berth possibilities found for this stretch.
                  </p>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(seatPlan.allPossibilities || []).map((hop, idx) => (
                      <div
                        key={idx}
                        style={{
                          border: '1px solid',
                          borderColor: hop.type === 'vacant' ? '#86efac' : '#fca5a5',
                          background: hop.type === 'vacant' ? '#f0fdf4' : '#fef2f2',
                          borderRadius: 10,
                          padding: 12,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: hop.options.length > 0 ? 8 : 0,
                            fontWeight: 600,
                            fontSize: 13,
                          }}
                        >
                          <span>
                            {hop.type === 'vacant' ? `Hop ${idx + 1}: ` : 'Gap (No vacant seat): '}
                            {hop.fromName} ({hop.from}) → {hop.toName} ({hop.to})
                          </span>
                          <span className="mono" style={{ fontSize: 12, color: '#64748b' }}>
                            {hop.distanceKm} km
                          </span>
                        </div>
                        {hop.options.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {hop.options.map((opt, oIdx) => (
                              <span
                                key={oIdx}
                                style={{
                                  background: '#ffffff',
                                  border: '1px solid #bbf7d0',
                                  borderRadius: 6,
                                  padding: '4px 8px',
                                  fontSize: 12,
                                }}
                                title={`Full vacant stretch: ${opt.fullFrom} → ${opt.fullTo}`}
                              >
                                <strong>{opt.coachName}-{opt.berthNo}</strong> ({formatBerthCode(opt.berthCode)}) · till {opt.reachesTo}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
