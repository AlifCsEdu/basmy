# Bas My City Data

## Overview

This folder contains extracted bus route and stop data from Bas My mobile applications for Malaysian cities.

## Extraction Status

### API extractions (5 cities)

- OK **Kota Bharu, Kelantan** (Complete)
- 16 routes | 146 stops | 640 associations
- Location: `kotabharu/`
- API: `/bus/app/emutiara/poi/v2`

- OK **Kuala Terengganu, Terengganu** (Complete)
- 9 routes | 263 stops | 663 associations
- Location: `kualaterengganu/`
- API: `/bus/app/kuala_terengganu/poi/v2` (underscore!)

- OK **Kota Setar (Alor Setar), Kedah** (Complete)
- 7 routes | 125 stops | 430 associations
- Location: `kotasetar/`
- API: `/bus/app/gopi/poi/v2`

- OK **Kangar, Perlis** (Complete)
- 7 routes | 111 stops | 270 associations
- Location: `kangar/`
- API: `/bus/app/kangar/poi/v2`

- OK **Kuching, Sarawak** (Complete)
- 9 routes | 155 stops | 267 associations
- Location: `kuching/`
- API: `/bus/app/biaramas/poi/v2`

**TOTAL (API extracts):** 48 routes | 800 stops | 2,270 associations across these cities.

### CSV-derived additions (early data)

**Warning:** Ipoh, Perak (CSV generated - needs validation)
- 10 routes | 341 stops | generated from `stops.csv`
- Location: `ipoh/`
- Notes: inbound legs are auto-reversed from the outbound order until the official API is reverse engineered.

**Warning:** Melaka, Melaka (CSV generated - needs validation)
- 22 routes | 120 stops | generated from `stops.csv`
- Location: `melaka/`
- Notes: timetable titles from `schedules.json` provide display names; inbound legs are auto-reversed.

**Warning:** Seremban, Negeri Sembilan (CSV generated - needs validation)
- 10 routes | 265 stops | generated from `stops.csv`
- Location: `seremban/`
- Notes: mix of loop and trunk services; routes require API extraction for precise sequencing.

## Folder Structure

```
city_data(new)/
├── README.md                    # This file
├── EXTRACTION_REPORT.md         # Detailed extraction report
└── kotabharu/                   # Kota Bharu data
    ├── routes.json              # Complete route data (138 KB)
    ├── stops.json               # All bus stops (27 KB)
    └── report.txt               # Summary statistics
```

## Data Files

### routes.json
Complete route information including:
- Route ID, code, and name
- All stops on each route
- Stop sequences and directions
- Coordinates for mapping

### stops.json  
All unique bus stops with:
- Stop ID and name
- Geographic coordinates
- List of routes serving each stop

### report.txt
Summary statistics:
- Total routes and stops
- Route breakdown with stop counts
- Direction information

## Using The Data

### Load in Python
```python
import json

# Load routes
with open('kotabharu/routes.json', 'r', encoding='utf-8') as f:
    routes = json.load(f)

# Load stops
with open('kotabharu/stops.json', 'r', encoding='utf-8') as f:
    stops = json.load(f)

# Example: Print all route names
for route in routes:
    print(f"{route['route_code']}: {route['name']}")
```

### Load in JavaScript
```javascript
// For web applications
fetch('kotabharu/routes.json')
  .then(response => response.json())
  .then(routes => {
    routes.forEach(route => {
      console.log(`${route.route_code}: ${route.name}`);
    });
  });
```

## Data Format

### Route Object
```json
{
  "route_id": "R30425",
  "route_code": "D10",
  "name": "D10 KOTA BHARU - PENGKALAN CHEPA",
  "stops": [
    {
      "stop_id": "S7497",
      "sequence": 1,
      "direction": "inbound",
      "stop_name": "STESEN BAS KOTA BHARU",
      "latitude": 6.128142,
      "longitude": 102.239464
    }
  ]
}
```

### Stop Object
```json
{
  "stop_id": "S7497",
  "name": "STESEN BAS KOTA BHARU",
  "latitude": 6.128142,
  "longitude": 102.239464,
  "routes": ["R30425", "R30428", "R30431"]
}
```

## Data Quality

All Kota Bharu data has been validated:
- OK Complete coordinates for all stops
- OK Proper stop sequencing  
- OK Direction labels (inbound/outbound)
- OK No duplicates or missing data
- OK Coordinates within expected bounds

## Extraction Method

Data was extracted through:
1. Reverse engineering of APK files
2. Discovery of public API endpoints
3. Grid search across city coordinates
4. Automated validation and quality checks

See `EXTRACTION_REPORT.md` for complete technical details.

## Updates

To refresh the data:
```bash
# From repo root
python tools/generate_missing_city_json.py --city ipoh --city melaka --city seremban
```

This will check all cities for new data and update the files accordingly.

## License

This data was extracted from publicly accessible APIs provided by Bas My for informational purposes.

---

**Last Updated:** October 4, 2025  
**Data Source:** Bas My Mobile API  
**Extraction Tool:** Custom Python scripts (reverse engineered)
