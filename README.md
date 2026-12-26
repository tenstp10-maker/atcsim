# BWI Airport Live Ops

An airport operations simulator of Baltimore/Washington (BWI), driven by real flight records from October 2026. It runs in the browser as a single HTML page.

## Play

Open `index.html` in a browser. It needs no internet connection.

Pick one of seven real days, then:

- **Watch the real day:** takeoffs and landings at their recorded minute
- **Duty manager:** run ground crews and security, and try to beat BWI's actual on-time rate
- **Tower controller:** also clear every approach, pushback and takeoff

Tap **3D** to see the same day from the control tower, behind any plane, or with a free camera. The 3D view needs WebGL.

`halden.html` is an earlier version at a fictional airport, with a narrated demo of air traffic control radio calls.

## What is real, and what is not

Flight times, tail numbers, delay causes, weather, runways, taxiways and gate positions come from the sources below. Gate and runway per flight are not in the federal records: gates are assigned within each airline's real concourse, and runways follow the recorded wind. Passenger and crew numbers are estimates. In 3D, building heights, trees, aircraft shapes and how much sky the clouds cover are estimates too. Cargo, private and international flights are not in the federal file.

## Data

- Flights: US Bureau of Transportation Statistics on-time file, October 2026, read from a public mirror
- Map: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. `src/geo.json` is derived from it and is available under the [ODbL](https://opendatacommons.org/licenses/odbl/)
- Runway coordinates: [OurAirports](https://ourairports.com/data/)
- Aircraft types: [tar1090-db](https://github.com/wiedehopf/tar1090-db)
- Weather: [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/)
- Runway use: FAA capacity profile for BWI
- 3D: [three.js](https://threejs.org) 0.160.1, MIT License
- Font: Barlow Semi Condensed, SIL Open Font License

## Build

`python3 build.py` rebuilds `index.html` from `src/`. `node tools/test.js` runs all seven days without a display. The other scripts in `tools/` show how the map and flight data were made; they need the source files, which are not included.

Unofficial. Not connected to BWI, the FAA or any airline. Not for navigation or real flying.
