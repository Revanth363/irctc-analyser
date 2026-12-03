# IRCTC Analyser

A personal Indian Railways reservation chart & occupancy intelligence dashboard. Go beyond basic vacant-berth counts to explore station-wise occupancy, berth-level `+In` / `-Out` transitions, 9-bay coach layouts, individual berth lifecycles, and journey-stretch vacancy rankings.

---

## Features

- **Train Search & History:** Autocomplete by train number or name, plus an in-memory recent history of the last 6 searched trains.
- **Journey Stretch Simulator:** Select any `From → To` station pair on the route to re-evaluate berth availability, coach summaries, and vacancy rankings from the cached chart without re-fetching.
- **Station-wise Occupancy:** Per-leg `Dist`, `Cum.`, `Dep`, `+In`, `-Out`, `Occupied`, `Vacant`, and `Occ. %` across the full route (with `Total In === Total Out` across the complete journey).
- **Real Train Coach Layout:** 72-berth coaches rendered as 9 bays (`LB`, `MB`, `UB`, `SL`, `SU`) with color-coded square berth boxes (`Vacant`, `Occupied`, `Partial`, `Disabled`).
- **Berth Lifecycle:** Click any berth box to inspect its segmented route bar and individual `splitNo` intervals.
- **Coach Comparison & Vacancy Insights:** Compare vacancy across coaches (`B1`–`B7`, etc.) and rank the longest contiguous vacant segments by distance.
- **Responsive UI:** Works on desktop and mobile (`320px+`).

---

## Tech Stack

- **Frontend:** React, Vite, Axios, Recharts, Lucide React
- **Backend:** Node.js, Express, Playwright (Chromium), In-Memory Cache (no database required)

---

## Running Locally

1. **Install dependencies:**
   ```powershell
   npm install --prefix server
   npm install --prefix client
   npx --prefix server playwright install chromium
   ```

2. **Start the backend (`http://localhost:5000`):**
   ```powershell
   npm run dev --prefix server
   ```

3. **Start the frontend (`http://localhost:5173`):**
   ```powershell
   npm run dev --prefix client
   ```
   *(To access from your phone on the same Wi-Fi, run `npm run dev --prefix client -- --host`.)*
