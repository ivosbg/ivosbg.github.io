# Sofia Motion — fully static GitHub Pages website

Sofia Motion is a map-first public-transport dashboard for Sofia. It displays the actual bus, tram and trolleybus locations published by Sofia Urban Mobility Centre. Public route labels are resolved from the official static GTFS routes.txt file and route_short_name; internal route IDs are never treated as public line numbers.

This version has no Node.js server, no API hosting service, and no paid backend. GitHub Actions fetches and decodes the official feeds, writes JSON data files, and publishes them with the static website to GitHub Pages. The browser reads those same-origin JSON files, so it does not depend on cross-origin browser access to the official API.

There are no sample vehicles. If an official feed cannot be fetched, the site shows an error state instead of made-up positions.

## Publish on GitHub Pages

1. Open Settings → Pages in the repository.
2. Under Build and deployment → Source, select GitHub Actions.
3. Open the Actions tab and check Publish Sofia Motion to GitHub Pages. You can also choose Run workflow to refresh the site manually.
4. When the workflow succeeds, open Settings → Pages and use the published website link.

The workflow runs on commits to main, can be started manually, and is scheduled every five minutes. It fetches the latest available official data, builds the static site in dist/, and deploys that folder.

## Interface layer

- `liquid-glass-plus.css` is the last stylesheet loaded. It adds the thicker glass material, drifting aurora tint, pointer-lit highlights, the sliding filter lens and the entrance animations on top of `liquid-glass.css`.
- `glass-fx.js` drives the pointer highlight, filter lens, number count-up and list cascade. It is progressive enhancement; the page works without it.
- All motion respects `prefers-reduced-motion` and the in-app Battery saver switch.

## Data freshness and limitations

- GitHub Actions scheduled workflows have a minimum interval of five minutes. Actual start times can be delayed, so the public Pages site is not a second-by-second live tracker.
- The browser checks the published files every minute, but a new official data snapshot is only published when the GitHub Actions workflow finishes.
- The manual refresh button reloads the newest published snapshot. It does not start an upstream fetch from the visitor's browser.
- If the official feed is unavailable during a build, the site publishes an explicit error for that data source and the next scheduled run retries. It does not invent vehicle positions.

## Run the build locally (optional)

You do not need Node.js. Install Python 3.10 or newer and run:

    python -m pip install -r requirements.txt
    python -m unittest discover -s tests -v
    python scripts/build_pages.py
    python -m http.server 8000 --directory dist

Then open http://127.0.0.1:8000.

To prepare only the site files without requesting data:

    python scripts/build_pages.py --assets-only

The generated static website is written to dist/.

## Data sources and attribution

- Vehicle positions: https://gtfs.sofiatraffic.bg/api/v1/vehicle-positions
- Static GTFS ZIP and route table: https://gtfs.sofiatraffic.bg/api/v1/static
- Service alerts: https://gtfs.sofiatraffic.bg/api/v1/alerts
- Stops and the lines serving them: derived from the same static GTFS ZIP (stops.txt, trips.txt, stop_times.txt, routes.txt).
- Cycling overlay: SofiaPlan ArcGIS FeatureServer layer 109. Source data is dated 1 February 2021, so it is not shown as a live construction-status layer.
- Background map: OpenStreetMap contributors.

Public-transport data attribution: Център за градска мобилност / Столична община, CC BY 4.0. Cycling overlay: Софияплан / SofiaPlan GIS. Map tiles © OpenStreetMap contributors.

## Notes

- This app shows public-transport vehicles included in the published feed; it does not track rental scooters or private vehicles.
- Positions appear only when supplied by the official upstream feed. The feed can be empty or unavailable at times.
- GitHub Pages hosts only static files. The periodic GitHub Actions build is what fetches the official APIs and republishes their data.
- The map requires an internet connection to load OpenStreetMap tiles and Leaflet from the CDN.
