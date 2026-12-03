# IRCTC Analyser
## Phase 1 – Data Source Investigation & API Analysis

**Date:** 1 December 2026  
**Project:** IRCTC Analyser  
**Objective:** Investigate the data sources used by the official IRCTC Online Charts website and understand how train details, schedules, coach compositions, chart information, and berth-level journey allocations are retrieved.

---

# 1. Project Overview

IRCTC Analyser is a personal railway analytics project intended to analyze Indian Railways reservation chart information and provide insights into train occupancy, berth allocation, passenger movement, and journey-wise vacancy.

The objective is to go beyond simply displaying vacant berths and understand how occupancy changes across different stations and journey segments.

Before developing the application, we decided to investigate the data available through the IRCTC website.

Our first phase focuses on:

1. Identifying the API endpoints used by the IRCTC chart interface.
2. Understanding request parameters.
3. Inspecting API response structures.
4. Understanding the relationship between trains, stations, coaches, and berths.
5. Identifying which information can be used to calculate occupancy.

# 2. API Endpoints Identified

By inspecting Chrome Developer Tools → Network → Fetch/XHR on the official IRCTC website, we identified four relevant endpoints.

| No. | API Endpoint | HTTP Method | Purpose |
|---|---|---|---|
| 1 | `/eticketing/trainList` | GET | Retrieves train numbers and names |
| 2 | `/eticketing/protected/mapps1/trnscheduleenquiry/{trainNo}` | GET | Retrieves train route and timetable |
| 3 | `/online-charts/api/trainComposition` | POST | Retrieves coach composition and chart-related information |
| 4 | `/online-charts/api/vacantBerth` | POST | Retrieves berth-level journey allocation records |

These endpoints were observed through browser Network inspection. They have not been established as documented public APIs.

---

# 3. Train List API

### Endpoint

`https://www.irctc.co.in/eticketing/trainList`

**HTTP Method:** GET

### Request observations

The request does not require a request payload.

The following resource metadata was observed:

- Duration: approximately 2388.9 ms
- Transfer size: 68,907 bytes

### Response structure

The response contains train entries represented as strings.

Examples:

- `22636 - MADGAON EXP`
- `17289 - CCT MYS EXPRESS`
- `22637 - WEST COAST SFEXP`
- `12839 - CHENNAI MAIL`
- `12841 - COROMANDAL EXP`
- `20894 - VANDE BHARAT EXP`

The inspected response contained 6,549 lines.

### Potential application usage

This data can be used to implement:

- Train search.
- Train number lookup.
- Train name lookup.
- Train autocomplete.
- Train selection in the IRCTC Analyser interface.

The train list can act as an initial reference for selecting a train before retrieving its schedule and chart information.

---

# 4. Train Schedule Enquiry API

### Endpoint

`https://www.irctc.co.in/eticketing/protected/mapps1/trnscheduleenquiry/{trainNo}`

**HTTP Method:** GET

We inspected this endpoint using two different train numbers:

- 12759
- 12603

Example endpoint:

`https://www.irctc.co.in/eticketing/protected/mapps1/trnscheduleenquiry/12759`

### Response structure

The response contains the following information.

**Train-level information:**

- `trainNumber`
- `trainName`
- `stationFrom`
- `stationTo`
- `duration`
- `serverId`
- `timeStamp`
- `trainRunsOnMon`
- `trainRunsOnTue`
- `trainRunsOnWed`
- `trainRunsOnThu`
- `trainRunsOnFri`
- `trainRunsOnSat`
- `trainRunsOnSun`

**Station-level information inside `stationList`:**

- `stationCode`
- `stationName`
- `arrivalTime`
- `departureTime`
- `routeNumber`
- `haltTime`
- `distance`
- `dayCount`
- `stnSerialNumber`
- `boardingDisabled`
- `status`

### Example: Train 12759 – Charminar Express

The following route information was observed.

| No. | Station | Code | Arrival | Departure | Distance (km) |
|---:|---|---|---|---|---:|
| 1 | Tambaram | TBM | - | 17:30 | 0 |
| 2 | Chennai Egmore | MS | 18:00 | 18:05 | 25 |
| 3 | Chennai Beach | MSB | 18:18 | 18:20 | 30 |
| 4 | Sullurupeta | SPE | 19:48 | 19:50 | 112 |
| 5 | Nayudupeta | NYP | 20:13 | 20:15 | 139 |
| 6 | Gudur Jn | GDR | 20:38 | 20:40 | 167 |
| 7 | Nellore | NLR | 21:13 | 21:15 | 205 |
| 8 | Kavali | KVZ | 21:48 | 21:50 | 256 |
| 9 | Ongole | OGL | 22:43 | 22:45 | 321 |
| 10 | Chirala | CLX | 23:28 | 23:30 | 371 |
| 11 | Tenali Jn | TEL | 00:13 | 00:15 | 428 |
| 12 | Vijayawada Jn | BZA | 01:00 | 01:10 | 460 |
| 13 | Khammam | KMT | 02:39 | 02:40 | 560 |
| 14 | Dornakal Jn | DKJ | 03:04 | 03:05 | 582 |
| 15 | Mahbubabad | MABD | 03:19 | 03:20 | 607 |
| 16 | Warangal | WL | 04:18 | 04:20 | 667 |
| 17 | Kazipet Jn | KZJ | 04:38 | 04:40 | 677 |
| 18 | Secunderabad Jn | SC | 06:50 | 06:55 | 809 |
| 19 | Hyderabad Deccan | HYB | 08:10 | - | 818 |

The route continues across two calendar days, which is represented using `dayCount`.

### Potential application usage

This endpoint is particularly important for IRCTC Analyser.

It provides the station sequence and distance information required to:

- Map station codes to station names.
- Determine the order of stations.
- Identify the distance between stations.
- Understand arrival and departure times.
- Map berth journey intervals onto the train route.
- Calculate occupancy across consecutive route segments.

For example, if a berth has an allocation from TBM to SPE, the schedule provides the corresponding route interval.

---

# 5. Train Composition API

### Endpoint

`https://www.irctc.co.in/online-charts/api/trainComposition`

**HTTP Method:** POST

### Observed request payload

Example for train 12759:

```json
{
  "trainNo": "12759",
  "jDate": "2026-12-01",
  "boardingStation": "BZA"
}
```

### Response structure

The response contains several important fields.

**Train-level fields:**

- `trainNo`
- `trainName`
- `from`
- `to`
- `trainStartDate`
- `remoteLocationChartDate`
- `remote`
- `nextRemote`
- `avlRemoteForBooking`
- `destinationStation`
- `chartOneDate`
- `chartTwoDate`
- `error`

**Coach information:**

The `cdd` array contains coach records with:

- `coachName`
- `classCode`
- `positionFromEngine`
- `vacantBerths`

**Chart status information:**

The `chartStatusResponseDto` object contains:

- `chartOneFlag`
- `chartTwoFlag`
- `remoteStationCode`
- `trainStartDate`
- `messageType`
- `chartStatus`
- `messageIndex`

### Example coach composition observed

For train 12759, the response included:

| Coach | Class |
|---|---|
| A1 | 2A |
| A2 | 2A |
| A3 | 2A |
| B1 | 3A |
| B2 | 3A |
| B3 | 3A |
| B4 | 3A |
| B5 | 3A |
| B6 | 3A |
| HA1 | 1A + 2A |
| S1 | SL |
| S2 | SL |
| S3 | SL |
| S4 | SL |
| S5 | SL |
| S6 | SL |

The inspected response showed `positionFromEngine: 0` and `vacantBerths: 0` for the listed coaches.

**Important:** We have not established whether these zero values represent actual occupancy, unavailable information, or some other condition. They must not be interpreted as proof that every berth is occupied.

### Chart dates observed

For the inspected response:

- `chartOneDate`: 2026-11-30 15:04:37
- `chartTwoDate`: 2026-12-01 00:55:06
- `trainStartDate`: 2026-11-30
- `remoteLocationChartDate`: 2026-12-01
- `remote`: BZA
- `nextRemote`: HYB
- `destinationStation`: HYB

### Potential application usage

This API may provide the information needed to:

- Display train coach composition.
- Identify coaches belonging to different classes.
- Understand coach ordering.
- Display chart preparation information.
- Associate berth records with their respective coaches.
- Display chart status and chart dates.

Further experiments are needed to understand the exact meaning of all fields.

---

# 6. Vacant Berth API

### Endpoint

`https://www.irctc.co.in/online-charts/api/vacantBerth`

**HTTP Method:** POST

This is currently the most interesting endpoint discovered because its response contains individual coach and berth records along with journey station information.

### Observed request parameters

An example request for train 12759:

```json
{
  "trainNo": "12759",
  "boardingStation": "SPE",
  "remoteStation": "TBM",
  "trainSourceStation": "TBM",
  "chartType": 2,
  "cls": "3A",
  "jDate": "2026-12-01"
}
```

The request parameters are:

| Parameter | Description |
|---|---|
| `trainNo` | Selected train number |
| `boardingStation` | Selected boarding station |
| `remoteStation` | Remote station used by the chart interface |
| `trainSourceStation` | Train source station |
| `chartType` | Chart type parameter |
| `cls` | Selected travel class |
| `jDate` | Journey date |

### Response structure

The response contains a top-level key:

`vbd`

It is an array of records.

Each record contains:

| Field | Description |
|---|---|
| `coachName` | Coach identifier |
| `berthCode` | Berth code |
| `berthNumber` | Berth number |
| `from` | Starting station code in the record |
| `to` | Ending station code in the record |
| `splitNo` | Additional split identifier |

Example:

```json
{
  "vbd": [
    {
      "coachName": "B1",
      "berthCode": " ",
      "berthNumber": 72,
      "from": "SKM",
      "to": "OGL",
      "splitNo": 1
    }
  ]
}
```

The actual response contains multiple records in this format.

## 6.1 First experiment – Train 12759

Request configuration:

| Parameter | Value |
|---|---|
| Train number | 12759 |
| Boarding station | SPE |
| Remote station | TBM |
| Source station | TBM |
| Class | 3A |
| Journey date | 2026-12-01 |
| Chart type | 2 |

### Response analysis

The response contained:

- Total records: 391
- Coaches: B1, B2, B3, B4, B5, B6

Record distribution:

| Coach | Number of records |
|---|---:|
| B1 | 64 |
| B2 | 57 |
| B3 | 59 |
| B4 | 70 |
| B5 | 71 |
| B6 | 70 |
| **Total** | **391** |

Additional observations:

- All 391 records had a blank `berthCode`.
- `splitNo = 1`: 375 records.
- `splitNo = 2`: 16 records.
- There were 375 unique `(coachName, berthNumber)` combinations.
- Exactly 16 physical berth identifiers appeared twice, once with `splitNo = 1` and once with `splitNo = 2`.

### Example of duplicate berth records

One example was:

| Coach | Berth | Split | From | To |
|---|---:|---:|---|---|
| B1 | 57 | 1 | TBM | SPE |
| B1 | 57 | 2 | KMT | HYB |

Other examples included:

| Coach | Berth | Split | From | To |
|---|---:|---:|---|---|
| B1 | 16 | 1 | TBM | MSB |
| B1 | 16 | 2 | KVZ | BZA |
| B2 | 43 | 1 | TBM | MSB |
| B2 | 43 | 2 | WL | HYB |
| B1 | 70 | 1 | TBM | GDR |
| B1 | 70 | 2 | MABD | HYB |
| B1 | 67 | 1 | TBM | MS |
| B1 | 67 | 2 | WL | HYB |
| B1 | 24 | 1 | TBM | SPE |
| B1 | 24 | 2 | TEL | BZA |

The `from` and `to` fields contained station codes such as:

**From:**
- KMT
- KVZ
- KZJ
- MABD
- TBM
- TEL
- WL

**To:**
- BZA
- GDR
- HYB
- MS
- MSB
- NLR
- NYP
- OGL
- SPE
- TEL

### Initial interpretation

The endpoint appears to expose berth-level journey allocation information.

The combination of:

- Coach name
- Berth number
- From station
- To station
- Split number

could potentially be used to reconstruct the journey allocation associated with individual berths.

However, the exact meaning of `splitNo` and the precise interpretation of every record have not yet been independently confirmed.

We should not assume that every returned record represents an occupied berth or that `splitNo` necessarily means a chronological journey segment.

---

## 6.2 Second experiment – Train 12759, Sleeper class

A different request was inspected.

Request configuration:

| Parameter | Value |
|---|---|
| Train number | 12759 |
| Boarding station | BZA |
| Remote station | BZA |
| Source station | TBM |
| Class | SL |
| Journey date | 2026-11-30 |
| Chart type | 2 |

The response contained one record:

```json
{
  "vbd": [
    {
      "coachName": "S4",
      "berthCode": " ",
      "berthNumber": 65,
      "from": "KMT",
      "to": "MABD",
      "splitNo": 1
    }
  ]
}
```

This was a different train selection configuration and journey date from the earlier 3A experiment.

Therefore, the two responses should be treated as separate observations.

---

## 6.3 Third experiment – Train 12603, 3A class

We changed the selected train to 12603 to investigate whether the response structure was consistent across different trains.

### Request configuration

```json
{
  "trainNo": "12603",
  "boardingStation": "SKM",
  "remoteStation": "MAS",
  "trainSourceStation": "MAS",
  "chartType": 2,
  "cls": "3A",
  "jDate": "2026-12-01"
}
```

### Response

The response contained nine records.

| Coach | Berth | From | To | Split |
|---|---:|---|---|---:|
| B1 | 72 | SKM | OGL | 1 |
| B3 | 63 | NLR | OGL | 1 |
| B1 | 50 | NLR | KVZ | 1 |
| B1 | 5 | SKM | OGL | 1 |
| B1 | 4 | SKM | OGL | 1 |
| B1 | 42 | NLR | KVZ | 1 |
| B2 | 53 | NLR | KVZ | 1 |
| B2 | 54 | NLR | KVZ | 1 |
| B2 | 69 | NLR | SKM | 1 |

Observations:

- Total records: 9.
- Coaches present: B1, B2, B3.
- All records had `splitNo = 1`.
- All records had a blank `berthCode`.
- The response followed the same JSON structure as the 12759 response.

This supports the observation that the response structure is consistent across the two inspected trains.

---

## 6.4 Fourth experiment – Changing the boarding station

We wanted to investigate whether the selected boarding station affects the `vacantBerth` response.

Initially, the request used:

`boardingStation = SKM`

We then changed the boarding station to:

`boardingStation = MAS`

All other request parameters remained unchanged:

| Parameter | Previous | New |
|---|---|---|
| Train number | 12603 | 12603 |
| Boarding station | SKM | MAS |
| Remote station | MAS | MAS |
| Source station | MAS | MAS |
| Class | 3A | 3A |
| Journey date | 2026-12-01 | 2026-12-01 |
| Chart type | 2 | 2 |

We inspected the latest Network request payload and confirmed that `boardingStation` had actually changed to MAS.

### Result

The new `vbd` response was identical to the previous nine-record response.

### Observation

For this particular train, date, and class, changing the boarding station from SKM to MAS did not change the returned berth records.

This is an important observation.

However, we cannot yet conclude that `boardingStation` is universally ignored by the API. Additional experiments with different stations, trains, and chart selections are required.

---

# 7. Overall Findings

We have identified four useful data sources.

| Data source | Information available | Potential importance |
|---|---|---|
| Train list | Train numbers and names | Train selection |
| Train schedule | Station sequence, distances, arrival and departure times | Route modelling |
| Train composition | Coach names, classes, chart information | Coach modelling |
| Vacant berth | Coach, berth number, from, to, split number | Berth-level analysis |

### Most important discovery

The `vacantBerth` endpoint provides individual berth-related records instead of only aggregate vacancy counts.

For example:

`B1 → Berth 72 → SKM to OGL`

This opens up the possibility of building a berth-level analytical system.

By combining berth records with train schedules and coach composition, we may eventually be able to calculate:

- Occupancy across consecutive stations.
- Number of berths occupied on each route segment.
- Number of berths vacant on each route segment.
- Individual berth journey intervals.
- Coach-wise occupancy.
- Class-wise occupancy.
- Berth availability between selected stations.

These are potential capabilities, not yet implemented or experimentally verified.

---

# 8. Pending Investigations

We have not completed API investigation yet.

The following questions remain.

### A. Class-dependent response

Does changing:

`cls = 3A`

to:

`cls = 2A`

or:

`cls = SL`

return different berth allocations?

This will help us understand whether the endpoint filters berth records by class.

### B. Meaning of splitNo

Why do some physical berths appear more than once with different split numbers?

Does `splitNo` represent multiple allocations, separate journey portions, or another internal distinction?

We need more evidence before deciding.

### C. Meaning of blank berthCode

All inspected records had:

`berthCode = " "`

We need to investigate whether this is expected for this endpoint or whether another response contains populated values.

### D. Meaning of vacantBerths

The `trainComposition` response showed zero for `vacantBerths` in the inspected example.

We need to determine what this field represents and when it is populated.

### E. Chart type

We have so far observed:

`chartType = 2`

We need to understand whether other chart types produce different responses.

### F. Chart preparation status

We need to investigate how `chartOneFlag`, `chartTwoFlag`, and `chartStatus` behave before and after chart preparation.

### G. Relationship between chart data and station selection

We observed that changing the boarding station did not change the returned berth records in one experiment.

We need additional controlled experiments to understand this behavior.

---

# 9. Current Project Status

**Phase 1 – Data Source Investigation**

| Task | Status |
|---|---|
| Identify train list endpoint | Completed |
| Inspect train list response | Completed |
| Identify train schedule endpoint | Completed |
| Inspect train schedule response | Completed |
| Identify train composition endpoint | Completed |
| Inspect coach composition response | Completed |
| Identify vacant berth endpoint | Completed |
| Inspect 12759 berth response | Completed |
| Inspect 12603 berth response | Completed |
| Compare response structures across trains | Completed |
| Test boarding station variation | One experiment completed |
| Test class variation | Pending |
| Understand splitNo | Pending |
| Understand chart type variations | Pending |
| Validate occupancy calculations | Pending |

---

# 10. Next Steps

Once the IRCTC server is responsive again, we will continue with controlled experiments.

Our immediate next experiment is:

**Change only the class from 3A to 2A for train 12603.**

Keep the following parameters unchanged:

- Train number: 12603
- Boarding station: MAS
- Remote station: MAS
- Source station: MAS
- Journey date: 2026-12-01
- Chart type: 2

Then compare the new response with the previous nine-record 3A response.

After completing the remaining investigations, we can proceed to:

1. Data modelling.
2. Occupancy calculation engine.
3. Backend API development.
4. Frontend analytics and visualizations.

---

## Conclusion

The initial investigation has identified four relevant IRCTC endpoints and established their basic response structures.

The most promising discovery is the berth-level information returned by `vacantBerth`, particularly the combination of coach, berth number, starting station, and destination station.

The train schedule endpoint provides the route information needed to interpret those station codes.

Together, these data sources provide a promising foundation for IRCTC Analyser.

However, the exact semantics of berth records, split numbers, vacancy, and chart-related fields still require validation.

**Our current priority is understanding the data correctly before writing the occupancy calculation engine.**
