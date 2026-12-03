# IRCTC Analyser — Phase 2: Research Findings & Technical Handoff

This document captures what we discovered during the IRCTC chart investigation. It is intended to be your implementation reference, separating **verified endpoints, observed response structures, experimentally validated behaviour, and things we still do not know**.

**Reference test dataset:**
- **Train:** `12656` — **NAVJEEVAN SF EXPRESS**
- **Journey date:** 3 December 2026
- **Source:** `MAS` — Chennai Central
- **Destination:** `ADI` — Ahmedabad
- **Class:** `3A`
- **Boarding station used in requests:** `OGL`
- **Remote station:** `MAS`
- **Chart type:** `1`, unless otherwise specified
- **Vacancy records:** `493`
- **Unique physical berths in vacancy records:** `344`
- **3A coaches:** `7` (`B1`–`B7`)
- **Route stations:** `45`

---

## 1. API Endpoints Discovered

Base domain: `https://www.irctc.co.in`

### Endpoint 1 — Train List
`GET https://www.irctc.co.in/eticketing/trainList`

**Purpose:** Populate train search/autocomplete. Response is a comma-separated train list parsed into train numbers and names.

```json
{
  "trainNumber": "12656",
  "trainName": "NAVJEEVAN SF EXP",
  "value": "12656",
  "label": "12656 - NAVJEEVAN SF EXP"
}
```

### Endpoint 2 — Train Schedule
`GET https://www.irctc.co.in/eticketing/protected/mapps1/trnscheduleenquiry/{trainNo}`

Headers observed in the application:
```
greq: <current timestamp in milliseconds>
bmirak: webbm
```

**Important response field:** `stationList`.
```json
{
  "stationName": "GUDUR JN",
  "stationCode": "GDR",
  "dayCount": 1,
  "arrivalTime": "08:04",
  "departureTime": "08:06",
  "distance": 111
}
```

For train `12656`, we recovered 45 stations with a total route distance of 1,890 km. **Use the route array order for sequence calculations**—do not use `stnSerialNumber` as a replacement because observed data had a missing serial number.

### Endpoint 3 — Train Composition
`POST https://www.irctc.co.in/online-charts/api/trainComposition`

Headers: `Content-Type: application/json`, `Accept: application/json`

Example request:
```json
{
  "trainNo": "12656",
  "jDate": "2026-12-03",
  "boardingStation": "OGL"
}
```

| Field | Meaning / observed usage |
|---|---|
| `cdd` | Coach composition array |
| `coachName` | Coach identifier |
| `classCode` | Coach class |
| `positionFromEngine` | Coach position field |
| `vacantBerths` | Count supplied by API; semantics not established |
| `from` / `to` | Train source / destination |
| `remote` / `nextRemote` | Remote station / next remote station |
| `trainStartDate` | Journey date |
| `chartOneDate` / `chartTwoDate` | Chart 1 / Chart 2 preparation timestamps |

> **Note:** Do not interpret `vacantBerths: 0` as zero actual vacancies or full occupancy.

### Endpoint 4 — Vacancy Records
`POST https://www.irctc.co.in/online-charts/api/vacantBerth`

Example request:
```json
{
  "trainNo": "12656",
  "boardingStation": "OGL",
  "remoteStation": "MAS",
  "trainSourceStation": "MAS",
  "chartType": 1,
  "cls": "3A",
  "jDate": "2026-12-03"
}
```

Response contains `vbd` array:
```json
{
  "coachName": "B1",
  "berthCode": "L",
  "berthNumber": 49,
  "from": "MAS",
  "to": "NLR",
  "splitNo": 1
}
```

### Endpoint 5 — Coach Composition
`POST https://www.irctc.co.in/online-charts/api/coachComposition`

Example request:
```json
{
  "trainNo": "12656",
  "boardingStation": "OGL",
  "remoteStation": "MAS",
  "trainSourceStation": "MAS",
  "jDate": "2026-12-03",
  "coach": "B1",
  "cls": "3A"
}
```

Response structure:
```json
{
  "bdd": [
    {
      "cabinCoupeNameNo": "1",
      "berthCode": "L",
      "berthNo": 1,
      "from": "MAS",
      "to": "ADI",
      "bsd": [
        {
          "splitNo": 1,
          "from": "MAS",
          "to": "NLR",
          "quota": "GN",
          "occupancy": true
        },
        {
          "splitNo": 2,
          "from": "NLR",
          "to": "BPP",
          "quota": "GN",
          "occupancy": false
        }
      ],
      "enable": true
    }
  ]
}
```

| Field | Purpose |
|---|---|
| `bdd` | Array of physical berth entries |
| `berthNo` | Physical berth number |
| `berthCode` | Berth type |
| `cabinCoupeNameNo` | Cabin/coupe identifier |
| `bsd` | Nested berth segment details |
| `splitNo` | Segment identifier supplied by IRCTC |
| `from` / `to` | Segment starting / ending station |
| `quota` | Quota associated with segment |
| `occupancy` | Boolean occupancy state (`true` = occupied, `false` = vacant) |
| `enable` | Whether the berth is enabled |

---

## 2. What We Experimentally Established

### A. Vacancy Endpoint and Coach Composition Agree
Comparing `vacantBerth.vbd` against `coachComposition.bdd[].bsd[]` where `occupancy === false` (matched on `coachName + berthNo + from + to`):

| Coach | Berths in layout | Occupied segments | Vacant segments | Vacancy matches |
|---|---:|---:|---:|---:|
| B1 | 72 | 116 | 91 | 91/91 |
| B2 | 72 | 76 | 66 | 66/66 |
| B3 | 72 | 77 | 54 | 54/54 |
| B4 | 72 | 76 | 83 | 83/83 |
| B5 | 72 | 95 | 99 | 99/99 |
| **Total** | **360** | **440** | **393** | **393/393** |

### B. Vacancy Dataset Statistics (12656 — 3A)
- **Total records:** 493 across `B1`–`B7` (`344` unique berths)
- **Valid route intervals:** 493/493 (0 anomalies)
- **Total route distance:** 1,890 km

### C. Official Chart Cross-Validation
- `B1–49` (`MAS→NLR`, `WL→CD`, `NN→AN`, `BRC→ADI`) and `B1–2` (`MAS→OGL`, `KMT→WL`, `UDN→ST`) matched the IRCTC reservation chart.
- Chart footer count and API both gave **493** records.

### D. Chart Type Changes Vacancy Data
- `chartType: 1` vs `chartType: 2` for `12656`, `3A`, `2026-12-01`, `B6` returned different vacancy intervals and `splitNo` values.
- `chartType` must be stored as part of the dataset identity; never merge Chart 1 and Chart 2.

---

## 3. Route-Segment Calculation

A vacancy interval `[fromIndex, toIndex)` is active on route segment `i` if:
```js
fromIndex <= i && toIndex >= i + 1
```
Count unique physical berths using `${coachName}-${berthNumber}` so multiple intervals on the same berth are never double-counted on the same segment.

---

## 4. Coach Layout Findings

- `B1`–`B5` each had 72 berths (`18 L`, `18 M`, `18 U`, `9 R`, `9 P`), all `enable: true`.
- Calculate selected-stretch state directly from `bsd[]` segments rather than copying overall berth status.
- Do not hardcode `72` as the capacity of every coach type.

---

## 5. Recommended Architecture & MongoDB Data Model

Dataset key: `trainNo + journeyDate + classCode + chartType`

Collections:
1. `TrainDataset` — train metadata, chart info, and ordered `route[]`
2. `CoachData` — coach composition and normalized `berths[].segments[]`
3. `VacancyData` — original `vbd` records (plus raw responses for reprocessing)

Backend APIs to implement:
- `GET /api/trains/search?q=`
- `GET /api/trains/:trainNo/schedule`
- `POST /api/analysis/fetch`
- `GET /api/analysis/:datasetId`
- `GET /api/analysis/:datasetId/coaches`
- `GET /api/analysis/:datasetId/coaches/:coachName`
- `GET /api/analysis/:datasetId/berths/:coachName/:berthNo`
- `GET /api/analysis/:datasetId/route-occupancy`
- `GET /api/analysis/:datasetId/vacancy-ranking`

---

## 6. Boundaries (Not Yet Established)

- Exact meaning/generation rule of `splitNo` (preserve original value)
- Meaning of `trainComposition.vacantBerths`
- Capacity of every coach type
- Exact meaning of every quota code
- Whether all trains/chart types use identical response structures
- Actual passenger boarding/alighting counts (do not invent these metrics in the UI until a reliable source is established)

---

## 7. Implementation Checklist

1. Create the project and connect MongoDB (`client/` React + `server/` Express/Mongoose)
2. Implement the IRCTC data services
3. Save and verify the reference dataset (`12656`, `3A`, `2026-12-03`)
4. Build the normalization engine
5. Build the occupancy engine
6. Build the first dashboard
7. Add advanced features (vacancy intelligence, historical snapshots, journey simulation)
