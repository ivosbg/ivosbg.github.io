# Bolt City Fleet

A responsive scooter map dashboard inspired by the reference map app. The included positions are generated demo data for central Sofia; they do not represent live Bolt vehicles.

## Run locally

Requires Node.js 18 or newer. From this folder, run:

```sh
node server.mjs
```

Then open `http://localhost:4173`.

## Connect an authorized feed

The app reads `GET /api/scooters`. With no environment variables configured, the server serves `data/scooters.json` and marks the interface as **DEMO FEED**. To connect your own authorized feed, configure the Node server with:

- `SCOOTER_FEED_URL`: a private server-accessible endpoint that returns a JSON array, `{ "scooters": [...] }`, or `{ "data": { "scooters": [...] } }`.
- `SCOOTER_FEED_TOKEN`: optional bearer token. This stays in the server environment and is never sent to the browser.

Each row needs an ID and latitude/longitude. Optional fields include `status`, `battery`, `area`, `seen`, and `model`. The adapter accepts common coordinate aliases and filters invalid coordinates. Keep the feed endpoint and credentials on a trusted server; the browser only calls this app’s `/api/scooters` route.

Bolt says it does not provide a public rider API. Its Fleet API is for approved fleet partners and focuses on partner fleet data. Confirm that your access and the fields cover your specific scooters before wiring it in. This project does not access private Bolt app endpoints.

## Map

Leaflet and the OpenStreetMap based Carto tiles load from public CDNs, so the map needs internet access. Scooter records are requested from the local Node server every 30 seconds.
