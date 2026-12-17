# Sofia Motion — GitHub Pages + local version

Sofia Motion is a map-first public-transport dashboard for Sofia. It displays the actual bus, tram and trolleybus locations published by Sofia Urban Mobility Centre. Public route labels are resolved from the official static GTFS `routes.txt` file and `route_short_name`; internal route IDs are never treated as public line numbers.

This project supports two deployment modes:

- **GitHub Pages:** a static site published with GitHub Actions. The workflow downloads and decodes the official feeds, writes JSON snapshots, and deploys the site every five minutes. GitHub Pages cannot run the Node.js API server itself.
- **Windows/macOS/Linux:** runs the included Node.js server and fetches the official sources directly, refreshing positions every 20 seconds.

There are no sample vehicles. If the official feed cannot be fetched, the map shows an error state instead of made-up positions.

## Publish on GitHub Pages

1. Commit the project files to the repository's `main` branch. Make sure `.github/workflows/pages.yml` is included.
2. Open **Settings → Pages** in the repository.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Open **Actions** and check **Publish Sofia Motion to GitHub Pages**. You can also choose **Run workflow** to trigger it manually.
5. When the workflow succeeds, open **Settings → Pages** and use the published site link.

The Pages build publishes the HTML/CSS/JavaScript together with JSON snapshots under `data/`. The `config.js` file generated during the build switches the browser to static snapshot mode automatically. Relative paths also support repository subpaths.

### Data freshness on GitHub Pages

GitHub Actions scheduled workflows have a minimum interval of five minutes. Actual start times can be delayed by GitHub, so the public Pages site is **not a second-by-second live tracker**. The page checks the deployed snapshot in the browser every minute and labels the connection as a published snapshot. The upstream data is refreshed when the workflow runs. The manual refresh button reloads the latest published snapshot; it cannot start an upstream fetch from the static website.

### If the workflow fails

- Open **Actions**, select the latest workflow run, and inspect the failing step.
- Check that **Settings → Pages → Source** is set to **GitHub Actions**.
- Confirm the workflow file is present at `.github/workflows/pages.yml` on the default branch.
- A temporary upstream feed outage does not insert fake positions. The workflow publishes a clear data-source error, and the next scheduled run retries the feed.

## Deploy an always-on live API on Render

GitHub Pages cannot run a Node.js process. To make the public map fetch live vehicle positions every 20 seconds, deploy the API as a separate Render web service and let the Pages build point to it.

1. Have a parent or guardian review and approve the hosting account and billing. The included `render.yaml` Blueprint uses Render's paid Starter compute plan so the API does not sleep when idle.
2. In Render, create a new **Blueprint** and connect this repository, `ivosbg/ivosbg.github.io`. Render reads `render.yaml` and prepares the `sofia-motion-api` web service. Review the plan and price before selecting **Deploy Blueprint**.
3. After the deploy succeeds, open the service's URL, for example `https://sofia-motion-api.onrender.com`. Test `https://YOUR-SERVICE.onrender.com/api/health`; it should return JSON with `"ok": true`.
4. In GitHub, open **Settings → Secrets and variables → Actions → Variables** and create a repository variable named `SOFIA_MOTION_API_URL`. Set its value to the service's HTTPS base URL (no trailing slash), for example `https://sofia-motion-api.onrender.com`.
5. Run **Actions → Publish Sofia Motion to GitHub Pages → Run workflow**, or push a new commit to `main`.

The Pages build writes the API URL into its generated `config.js`. The browser then requests `/api/vehicles` and `/api/cycling` from the hosted Node.js service and polls vehicle positions every 20 seconds. If `SOFIA_MOTION_API_URL` is not set, the Pages site stays in its existing static-snapshot mode.

**Cost and free-tier note:** Render's Free web services spin down after 15 minutes without inbound traffic and can take about a minute to wake up. They are not a continuously running API. Render currently lists the Starter web-service compute plan at **US$7/month**; confirm current pricing and any usage charges in Render before deployment. No hosting service is created by committing this Blueprint.

## Run locally with Node.js

Use a supported Node.js LTS release (Node.js 22 or newer): https://nodejs.org/. The repository includes `.nvmrc` for Node.js 26.

**Windows:** extract the project folder and double-click `start.bat`. It checks the Node.js version, installs dependencies when needed, and starts the local server.

**macOS / Linux:** open a terminal in the project folder and run:

```bash
bash start.sh
```

You can also start it manually on any supported platform:

```bash
npm install
npm start
```

Then open `http://127.0.0.1:4173`. Check that the Node.js API is running at `http://127.0.0.1:4173/api/health`. Run `npm test` to execute the route-mapping unit tests and the server startup smoke test.

The local Node.js server fetches the official feeds itself and refreshes vehicle data in the browser every 20 seconds. You can change the port with `PORT=4174 npm start`. For a hosted Node.js service, set `HOST=0.0.0.0` and `PORT` to the port supplied by the hosting provider.

**Important:** GitHub Pages only hosts the static website and periodic JSON snapshots. It does not run this Node.js server. To make the Node.js API available publicly, the server must be deployed separately to a Node.js host; the Pages site can then be configured to use that API.

## Development commands

```bash
npm install
npm test
npm start
npm run build:pages:assets
npm run build:pages
```

The generated static website is written to `dist/`.

## Data sources and attribution

- Vehicle positions: `https://gtfs.sofiatraffic.bg/api/v1/vehicle-positions`
- Static GTFS ZIP and route table: `https://gtfs.sofiatraffic.bg/api/v1/static`
- Service alerts: `https://gtfs.sofiatraffic.bg/api/v1/alerts`
- Cycling overlay: SofiaPlan ArcGIS FeatureServer layer 109. Source data is dated **1 February 2021**, so it is not shown as a live construction-status layer.
- Background map: OpenStreetMap contributors.

Public-transport data attribution: **Център за градска мобилност / Столична община**, CC BY 4.0. Cycling overlay: Софияплан / SofiaPlan GIS. Map tiles © OpenStreetMap contributors.

## Notes and limitations

- This app shows public-transport vehicles included in the published feed; it does not track rental scooters or private vehicles.
- Positions appear only when supplied by the official upstream feed. The feed can be empty or unavailable at times.
- On GitHub Pages the feed is a periodically refreshed static snapshot. For true 20-second browser updates, use the local Node server or host the API server separately; GitHub Pages itself cannot run server-side code.
- The map requires an internet connection to load OpenStreetMap tiles and Leaflet from the CDN.
