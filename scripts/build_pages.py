#!/usr/bin/env python3
"""Build a static Sofia Motion website and data snapshots for GitHub Pages."""
from __future__ import annotations

import argparse
import csv
import io
import json
import math
import sys
import urllib.error
import urllib.request
import zipfile
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from pathlib import Path
from typing import Any

from google.transit import gtfs_realtime_pb2

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist"
TIMEOUT_SECONDS = 20
URLS = {
    "vehicles": "https://gtfs.sofiatraffic.bg/api/v1/vehicle-positions",
    "trip_updates": "https://gtfs.sofiatraffic.bg/api/v1/trip-updates",
    "static_gtfs": "https://gtfs.sofiatraffic.bg/api/v1/static",
    "alerts": "https://gtfs.sofiatraffic.bg/api/v1/alerts",
    "cycling": (
        "https://gis.sofiaplan.bg/server/rest/services/programa_za_sofia/"
        "programa_sofia_atlas_na_analizite/FeatureServer/109/query?"
        "where=1%3D1&outFields=type%2Cposoka%2Clength&outSR=4326&f=geojson"
    ),
}
STATIC_FILES = ("index.html", "legal.html", "app.js", "styles.css", "dark-theme.css", "liquid-glass-precision.css", "liquid-glass.css", "liquid-glass-plus.css", "nav-ios27.css", "glass-ios27.css", "glass-fx.js", "liquid-gl.js", "perf.css", "extras.js", "i18n.js", "extras.css", "ui-ios27.css", "ui-ios27.js", "features.js", "features.css", "manifest.webmanifest", "sw.js", "favicon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/sofia-motion-logo.jpg", "icons/sofia-motion-192.jpg", "icons/sofia-motion-logo.png")


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_route_id(value: Any) -> str:
    route_id = str(value or "").strip()
    return route_id[6:] if route_id.lower().startswith("sofia:") else route_id


def build_route_lookup(csv_text: str) -> dict[str, dict[str, Any]]:
    """Parse routes.txt with proper CSV quoting and index public line labels."""
    reader = csv.DictReader(io.StringIO(csv_text.lstrip("\ufeff"), newline=""))
    headers = set(reader.fieldnames or [])
    if not {"route_id", "route_short_name"}.issubset(headers):
        raise ValueError("routes.txt is missing route_id or route_short_name")

    lookup: dict[str, dict[str, Any]] = {}
    for row in reader:
        route_id = normalize_route_id(row.get("route_id"))
        if not route_id:
            continue
        route_type_text = (row.get("route_type") or "").strip()
        try:
            route_type = int(route_type_text) if route_type_text else None
        except ValueError:
            route_type = None
        route = {
            "routeNumber": (row.get("route_short_name") or "").strip() or None,
            "routeName": (row.get("route_long_name") or "").strip(),
            "routeColor": (row.get("route_color") or "").strip().lstrip("#") or None,
            "routeType": route_type,
        }
        lookup[route_id] = route
        lookup[route_id.upper()] = route

    if not lookup:
        raise ValueError("No route records could be read from routes.txt")
    return lookup


def lookup_route(route_lookup: dict[str, dict[str, Any]] | None, route_id: str) -> dict[str, Any] | None:
    if not route_lookup:
        return None
    normalized = normalize_route_id(route_id)
    return route_lookup.get(normalized) or route_lookup.get(normalized.upper())


def fetch_bytes(url: str) -> bytes:
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "SofiaMotionGitHubPages/2.0 (public transit data snapshot)"},
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            body = response.read()
    except urllib.error.HTTPError as error:
        raise RuntimeError(f"Upstream returned HTTP {error.code}") from error
    except (TimeoutError, OSError) as error:
        raise RuntimeError(f"Could not reach upstream data source: {error}") from error
    if len(body) < 8:
        raise RuntimeError("The upstream feed returned an empty or incomplete response")
    return body


def fetch_json(url: str) -> dict[str, Any]:
    try:
        payload = json.loads(fetch_bytes(url).decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise RuntimeError(f"Upstream returned invalid JSON: {error}") from error
    if not isinstance(payload, dict):
        raise RuntimeError("Upstream JSON response was not an object")
    return payload


_STATIC_GTFS_BYTES: bytes | None = None


def open_static_gtfs() -> zipfile.ZipFile:
    """Download the static GTFS ZIP once per build and share it between data files."""
    global _STATIC_GTFS_BYTES
    if _STATIC_GTFS_BYTES is None:
        _STATIC_GTFS_BYTES = fetch_bytes(URLS["static_gtfs"])
    return zipfile.ZipFile(io.BytesIO(_STATIC_GTFS_BYTES))


def gtfs_member(archive: zipfile.ZipFile, filename: str) -> str | None:
    return next((n for n in archive.namelist() if n.lower().endswith(filename)), None)


def gtfs_rows(archive: zipfile.ZipFile, filename: str):
    """Stream a GTFS table row by row (stop_times.txt is large)."""
    name = gtfs_member(archive, filename)
    if not name:
        return None
    return csv.DictReader(io.TextIOWrapper(archive.open(name), encoding="utf-8-sig", newline=""))


def fetch_route_lookup() -> dict[str, dict[str, Any]]:
    with open_static_gtfs() as archive:
        routes_path = gtfs_member(archive, "routes.txt")
        if not routes_path:
            raise RuntimeError("The static GTFS ZIP does not contain routes.txt")
        routes_csv = archive.read(routes_path).decode("utf-8-sig")
    return build_route_lookup(routes_csv)


STOP_MODES = {0: "trams", 5: "trams", 3: "buses", 11: "trolleys", 1: "metro", 12: "metro"}


def line_sort_key(label: str) -> tuple[int, int, str]:
    digits = "".join(ch for ch in label if ch.isdigit())
    return (0, int(digits), label) if digits else (1, 0, label)


def is_closed_stop(code: str, name: str) -> bool:
    """Temporary stops that no longer exist but are still in the published GTFS."""
    text = (name or "").lower()
    return code in {"6689", "6671"} or ("гробищен парк драгалевци" in text and "временна" in text)


def build_stops_data(archive: zipfile.ZipFile) -> dict[str, Any]:
    """Bus, tram and trolleybus stops from static GTFS, with the public line numbers serving each.

    Record format: [stop_id, stop_code, name, latitude, longitude, buses, trams, trolleys, metro].
    """
    stop_rows = gtfs_rows(archive, "stops.txt")
    if stop_rows is None:
        raise RuntimeError("The static GTFS ZIP does not contain stops.txt")
    stops: dict[str, list[Any]] = {}
    for row in stop_rows:
        if (row.get("location_type") or "0").strip() not in ("", "0"):
            continue  # stations / entrances are not boarding points
        stop_id = (row.get("stop_id") or "").strip()
        try:
            lat, lon = float(row.get("stop_lat")), float(row.get("stop_lon"))
        except (TypeError, ValueError):
            continue
        if not stop_id or not (41.5 <= lat <= 43.8 and 22.0 <= lon <= 24.7):
            continue
        if is_closed_stop((row.get("stop_code") or "").strip(), row.get("stop_name") or ""):
            continue
        stops[stop_id] = [stop_id, (row.get("stop_code") or "").strip(), (row.get("stop_name") or "").strip(),
                          round(lat, 6), round(lon, 6)]

    lines_available = False
    served: dict[str, dict[str, set[str]]] = {}
    routes_name, trips_rows = gtfs_member(archive, "routes.txt"), gtfs_rows(archive, "trips.txt")
    times_rows = gtfs_rows(archive, "stop_times.txt")
    if routes_name and trips_rows is not None and times_rows is not None:
        route_lookup = build_route_lookup(archive.read(routes_name).decode("utf-8-sig"))
        trip_line: dict[str, tuple[str, str]] = {}
        for trip in trips_rows:
            info = lookup_route(route_lookup, trip.get("route_id") or "")
            mode = STOP_MODES.get(info.get("routeType")) if info else None
            if mode and info.get("routeNumber"):
                trip_line[(trip.get("trip_id") or "").strip()] = (mode, info["routeNumber"])
        for item in times_rows:
            line = trip_line.get((item.get("trip_id") or "").strip())
            if line:
                served.setdefault((item.get("stop_id") or "").strip(), {}).setdefault(line[0], set()).add(line[1])
        lines_available = True

    records = []
    for stop_id, record in stops.items():
        modes = served.get(stop_id, {})
        if lines_available and not modes:
            continue  # metro-only or unused stops
        records.append(record + [sorted(modes.get(m, ()), key=line_sort_key) for m in ("buses", "trams", "trolleys", "metro")])
    if not records:
        raise RuntimeError("No usable stops were found in the static GTFS data")
    return {
        "source": "Център за градска мобилност / Столична община",
        "licence": "CC BY 4.0",
        "linesAvailable": lines_available,
        "count": len(records),
        "snapshotGeneratedAt": utc_now(),
        "stops": records,
    }


def build_stops() -> dict[str, Any]:
    with open_static_gtfs() as archive:
        return build_stops_data(archive)


def build_planner_data(archive: zipfile.ZipFile) -> dict[str, Any]:
    """Build a compact directed stop-to-stop graph from official GTFS trip patterns.

    Edge durations are median scheduled times across trips on the same line.
    They are journey-duration estimates, not live departure predictions.
    """
    stop_rows = gtfs_rows(archive, "stops.txt")
    routes_path = gtfs_member(archive, "routes.txt")
    trips_rows = gtfs_rows(archive, "trips.txt")
    if stop_rows is None or not routes_path or trips_rows is None:
        raise RuntimeError("The static GTFS ZIP is missing stops.txt, routes.txt or trips.txt")

    stops: dict[str, dict[str, Any]] = {}
    for row in stop_rows:
        if (row.get("location_type") or "0").strip() not in ("", "0"):
            continue
        stop_id = (row.get("stop_id") or "").strip()
        try:
            lat, lon = float(row.get("stop_lat") or ""), float(row.get("stop_lon") or "")
        except ValueError:
            continue
        name = (row.get("stop_name") or "").strip()
        if stop_id and name and 41.5 <= lat <= 43.8 and 22.0 <= lon <= 24.7 and not is_closed_stop((row.get("stop_code") or "").strip(), name):
            stops[stop_id] = {
                "id": stop_id, "name": name, "code": (row.get("stop_code") or "").strip(),
                "lat": round(lat, 6), "lon": round(lon, 6),
            }

    route_lookup = build_route_lookup(archive.read(routes_path).decode("utf-8-sig"))
    trip_routes: dict[str, tuple[str, dict[str, Any], str]] = {}
    for row in trips_rows:
        trip_id = (row.get("trip_id") or "").strip()
        route_id = normalize_route_id(row.get("route_id") or "")
        route = lookup_route(route_lookup, route_id)
        mode = STOP_MODES.get(route.get("routeType")) if route else None
        if trip_id and route and route.get("routeNumber") and mode:
            trip_routes[trip_id] = (route_id, route, mode)

    times_rows = gtfs_rows(archive, "stop_times.txt")
    if times_rows is None:
        raise RuntimeError("The static GTFS ZIP does not contain stop_times.txt")

    def parse_gtfs_time(value: str) -> int | None:
        try:
            hours, minutes, seconds = (int(part) for part in value.split(":"))
            if hours < 0 or minutes > 59 or seconds > 59:
                return None
            return hours * 3600 + minutes * 60 + seconds
        except (ValueError, AttributeError):
            return None

    trip_stops: dict[str, list[tuple[int, str, int | None, int | None]]] = {}
    for row in times_rows:
        trip_id = (row.get("trip_id") or "").strip()
        stop_id = (row.get("stop_id") or "").strip()
        if trip_id not in trip_routes or stop_id not in stops:
            continue
        try:
            sequence = int(row.get("stop_sequence") or 0)
        except ValueError:
            continue

        arrival = parse_gtfs_time((row.get("arrival_time") or "").strip())
        departure = parse_gtfs_time((row.get("departure_time") or "").strip())
        trip_stops.setdefault(trip_id, []).append((sequence, stop_id, arrival, departure))

    durations: dict[tuple[str, str, str], list[int]] = {}
    edge_meta: dict[tuple[str, str, str], tuple[dict[str, Any], str]] = {}
    for trip_id, sequence in trip_stops.items():
        sequence.sort(key=lambda item: item[0])
        route_id, route, mode = trip_routes[trip_id]
        for first, second in zip(sequence, sequence[1:]):
            from_id, to_id = first[1], second[1]
            start = first[3] if first[3] is not None else first[2]
            end = second[2] if second[2] is not None else second[3]
            if start is None or end is None:
                continue
            seconds = end - start
            if seconds <= 0 or seconds > 3600:
                continue
            key = (from_id, to_id, route_id)
            durations.setdefault(key, []).append(seconds)
            edge_meta[key] = (route, mode)

    edges = []
    for (from_id, to_id, route_id), samples in durations.items():
        route, mode = edge_meta[(from_id, to_id, route_id)]
        ordered = sorted(samples)
        middle = len(ordered) // 2
        median = ordered[middle] if len(ordered) % 2 else (ordered[middle - 1] + ordered[middle]) / 2
        edges.append({
            "from": from_id, "to": to_id, "routeId": route_id,
            "line": str(route.get("routeNumber") or ""),
            "name": route.get("routeName") or "",
            "mode": mode, "color": "#" + (route.get("routeColor") or ""),
            "minutes": max(0.5, round(median / 60, 1)),
        })
    # Different GTFS stop IDs often represent platforms for different modes at
    # the same physical stop. Add short pedestrian links so transfers can work.
    def distance_m(first: dict[str, Any], second: dict[str, Any]) -> float:
        lat1, lat2 = math.radians(first["lat"]), math.radians(second["lat"])
        dlat = lat2 - lat1
        dlon = math.radians(second["lon"] - first["lon"])
        value = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
        return 6_371_000 * 2 * math.asin(math.sqrt(value))

    transfer_groups: dict[str, list[dict[str, Any]]] = {}
    name_groups: dict[str, list[dict[str, Any]]] = {}
    for stop in stops.values():
        if stop["code"]:
            transfer_groups.setdefault("code:" + stop["code"], []).append(stop)
        name_key = stop["name"].strip().casefold()
        if name_key:
            name_groups.setdefault(name_key, []).append(stop)

    transfer_pairs: set[tuple[str, str]] = set()
    for group in list(transfer_groups.values()) + list(name_groups.values()):
        for index, first in enumerate(group):
            for second in group[index + 1:]:
                if first["id"] == second["id"]:
                    continue
                pair = tuple(sorted((first["id"], second["id"])))
                if pair in transfer_pairs:
                    continue
                distance = distance_m(first, second)
                same_code = bool(first["code"] and first["code"] == second["code"])
                if distance <= (180 if same_code else 75):
                    transfer_pairs.add(pair)
                    walk_minutes = max(1.0, round(distance / 80, 1))
                    for origin, destination in ((first, second), (second, first)):
                        edges.append({
                            "from": origin["id"], "to": destination["id"],
                            "routeId": "__walk__", "line": "WALK", "name": "Pedestrian transfer",
                            "mode": "walk", "color": "#64748b", "minutes": walk_minutes,
                        })

    edges.sort(key=lambda edge: (edge["from"], edge["to"], edge["line"], edge["routeId"]))
    stop_records = sorted(stops.values(), key=lambda stop: (stop["name"].casefold(), stop["id"]))
    if not edges:
        raise RuntimeError("No usable scheduled stop-to-stop connections were found in GTFS")
    return {
        "source": "Център за градска мобилност / Столична община",
        "licence": "CC BY 4.0",
        "generatedAt": utc_now(),
        "durationBasis": "median scheduled time between consecutive stops",
        "stopCount": len(stop_records),
        "edgeCount": len(edges),
        "count": len(edges),
        "stops": stop_records,
        "edges": edges,
    }


def build_planner() -> dict[str, Any]:
    with open_static_gtfs() as archive:
        return build_planner_data(archive)


def as_number(value: Any) -> int | float | None:
    if value is None:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(number):
        return None
    return int(number) if number.is_integer() else number


def optional_number(message: Any, field: str) -> int | float | None:
    try:
        return as_number(getattr(message, field)) if message.HasField(field) else None
    except (ValueError, AttributeError):
        value = getattr(message, field, None)
        return as_number(value) if value not in (None, 0, "") else None


def message_has(message: Any, field: str) -> bool:
    try:
        return message.HasField(field)
    except (ValueError, AttributeError):
        return False


def feed_timestamp(feed: Any) -> int | float | None:
    return optional_number(feed.header, "timestamp") if message_has(feed, "header") else None


def build_trip_endpoints(trip_ids: set[str]) -> dict[str, tuple[str, str]]:
    """Resolve first and last scheduled stop names for the active vehicle trips."""
    if not trip_ids:
        return {}
    with open_static_gtfs() as archive:
        stop_rows = gtfs_rows(archive, "stops.txt")
        if stop_rows is None:
            return {}
        stop_names = {(row.get("stop_id") or "").strip(): (row.get("stop_name") or "").strip() for row in stop_rows}
        times_rows = gtfs_rows(archive, "stop_times.txt")
        if times_rows is None:
            return {}
        first_last: dict[str, tuple[int, str, int, str]] = {}
        for row in times_rows:
            trip_id = (row.get("trip_id") or "").strip()
            if trip_id not in trip_ids:
                continue
            stop_id = (row.get("stop_id") or "").strip()
            try:
                sequence = int(row.get("stop_sequence") or 0)
            except ValueError:
                continue
            current = first_last.get(trip_id)
            if current is None or sequence < current[0]:
                first_last[trip_id] = (sequence, stop_id, sequence, stop_id)
            elif sequence > current[2]:
                first_last[trip_id] = (current[0], current[1], sequence, stop_id)
    return {trip_id: (stop_names.get(first, first), stop_names.get(last, last)) for trip_id, (_, first, _, last) in first_last.items()}

def build_vehicle_shapes(trip_ids: set[str]) -> dict[str, Any]:
    """Return one coordinate array per unique GTFS shape plus a trip-to-shape index."""
    if not trip_ids:
        return {"tripToShape": {}, "shapes": {}}
    with open_static_gtfs() as archive:
        trips_rows = gtfs_rows(archive, "trips.txt")
        if trips_rows is None:
            return {"tripToShape": {}, "shapes": {}}
        trip_shapes = {}
        for row in trips_rows:
            trip_id = (row.get("trip_id") or "").strip()
            shape_id = (row.get("shape_id") or "").strip()
            if trip_id in trip_ids and shape_id:
                trip_shapes[trip_id] = shape_id
        wanted = set(trip_shapes.values())
        if not wanted or not gtfs_member(archive, "shapes.txt"):
            return {"tripToShape": {}, "shapes": {}}
        points: dict[str, list[tuple[int, float, float]]] = {}
        for row in gtfs_rows(archive, "shapes.txt") or []:
            shape_id = (row.get("shape_id") or "").strip()
            if shape_id not in wanted:
                continue
            try:
                lat = float(row.get("shape_pt_lat") or "")
                lon = float(row.get("shape_pt_lon") or "")
                sequence = int(row.get("shape_pt_sequence") or 0)
            except ValueError:
                continue
            if 41.5 <= lat <= 43.8 and 22.0 <= lon <= 24.7:
                points.setdefault(shape_id, []).append((sequence, lat, lon))
    by_shape = {
        shape_id: [[round(lat, 6), round(lon, 6)] for _, lat, lon in sorted(items)]
        for shape_id, items in points.items() if len(items) >= 2
    }
    return {
        "tripToShape": {trip_id: shape_id for trip_id, shape_id in trip_shapes.items() if shape_id in by_shape},
        "shapes": by_shape,
    }
def build_vehicles() -> dict[str, Any]:
    # Route labels are essential: do not publish a fresh-looking map with
    # every bus number silently replaced by an em dash.
    route_lookup = fetch_route_lookup()

    feed = gtfs_realtime_pb2.FeedMessage()
    feed.ParseFromString(fetch_bytes(URLS["vehicles"]))
    header_timestamp = feed_timestamp(feed)
    vehicles: list[dict[str, Any]] = []

    for entity in feed.entity:
        if not message_has(entity, "vehicle"):
            continue
        vehicle = entity.vehicle
        if not message_has(vehicle, "position"):
            continue
        position = vehicle.position
        latitude = as_number(position.latitude)
        longitude = as_number(position.longitude)
        if latitude is None or longitude is None:
            continue
        if latitude < 41.5 or latitude > 43.8 or longitude < 22.0 or longitude > 24.7:
            continue

        route_id = ""
        trip_id = ""
        if message_has(vehicle, "trip"):
            route_id = normalize_route_id(vehicle.trip.route_id)
            trip_id = str(vehicle.trip.trip_id or "")
        route_info = lookup_route(route_lookup, route_id)

        descriptor = vehicle.vehicle if message_has(vehicle, "vehicle") else None
        descriptor_id = str(descriptor.id or "") if descriptor else ""
        descriptor_label = str(descriptor.label or "") if descriptor else ""
        vehicle_id = descriptor_id or descriptor_label or str(entity.id or "") or f"vehicle-{len(vehicles) + 1}"
        timestamp = optional_number(vehicle, "timestamp")
        if timestamp is None:
            timestamp = header_timestamp

        vehicles.append({
            "id": str(vehicle_id),
            "label": descriptor_label or str(vehicle_id),
            "routeId": route_id,
            "routeNumber": route_info.get("routeNumber") if route_info else None,
            "routeName": route_info.get("routeName", "") if route_info else "",
            "routeColor": route_info.get("routeColor") if route_info else None,
            "routeType": route_info.get("routeType") if route_info else None,
            "tripId": trip_id,
            "latitude": latitude,
            "longitude": longitude,
            "bearing": as_number(position.bearing),
            "odometerMeters": optional_number(position, "odometer"),
            "speedMps": as_number(position.speed),
            "timestamp": timestamp,
            "currentStopSequence": optional_number(vehicle, "current_stop_sequence"),
            "stopId": str(vehicle.stop_id or ""),
            "vehicleStatus": optional_number(vehicle, "current_status"),
        })

    try:
        trip_endpoints = build_trip_endpoints({item["tripId"] for item in vehicles if item.get("tripId")})
    except Exception:
        trip_endpoints = {}  # Endpoint labels are optional; never block live positions.
    for item in vehicles:
        endpoints = trip_endpoints.get(item.get("tripId") or "")
        if endpoints:
            item["tripStartStop"], item["tripEndStop"] = endpoints

    try:
        vehicle_shapes = build_vehicle_shapes({item["tripId"] for item in vehicles if item.get("tripId")})
    except Exception:
        vehicle_shapes = {}  # Shape data is optional; never block live positions.
    unique_routes = {key.upper() for key in route_lookup} if route_lookup else set()
    return {
        "source": "Център за градска мобилност / Столична община",
        "licence": "CC BY 4.0",
        "feedTimestamp": header_timestamp,
        "receivedAt": int(datetime.now(timezone.utc).timestamp() * 1000),
        "snapshotGeneratedAt": utc_now(),
        "snapshotMode": "github-pages-static-snapshot",
        "routeLookupAvailable": True,
        "routeRecords": len(unique_routes),
        "count": len(vehicles),
        "vehicles": vehicles,
        "shapes": vehicle_shapes,
    }


def translation_text(translated: Any) -> str:
    # GTFS-Realtime exposes TranslatedString as a message containing a
    # repeated .translation field; it is not itself an iterable.
    items = list(getattr(translated, "translation", []))
    if not items:
        return ""
    bg = next((item for item in items if (item.language or "").lower().startswith("bg")), None)
    en = next((item for item in items if (item.language or "").lower().startswith("en")), None)
    return str((bg or en or items[0]).text or "")



def build_scheduled_metro_arrivals(now_utc: datetime | None = None) -> list[dict[str, Any]]:
    """Build next metro departures from the official static GTFS timetable.

    These are timetable estimates, not live train tracking or real-time predictions.
    """
    now_utc = now_utc or datetime.now(timezone.utc)
    sofia_tz = ZoneInfo("Europe/Sofia")
    now_local = now_utc.astimezone(sofia_tz)
    window_end = now_utc.timestamp() + 24 * 60 * 60
    service_dates = [now_local.date() - timedelta(days=1), now_local.date(), now_local.date() + timedelta(days=1)]

    with open_static_gtfs() as archive:
        routes_rows = gtfs_rows(archive, "routes.txt")
        trips_rows = gtfs_rows(archive, "trips.txt")
        times_rows = gtfs_rows(archive, "stop_times.txt")
        stops_rows = gtfs_rows(archive, "stops.txt")
        if any(rows is None for rows in (routes_rows, trips_rows, times_rows, stops_rows)):
            return []

        route_lookup = build_route_lookup(archive.read(gtfs_member(archive, "routes.txt")).decode("utf-8-sig"))
        metro_routes = {}
        # Re-read routes because the first reader is consumed only by lookup construction above.
        for route_id, info in route_lookup.items():
            if info.get("routeType") in (1, 12):
                metro_routes[route_id] = info
        stop_names = {(row.get("stop_id") or "").strip(): (row.get("stop_name") or "").strip() for row in stops_rows}

        calendar_rows = gtfs_rows(archive, "calendar.txt")
        service_rules = {}
        if calendar_rows is not None:
            for row in calendar_rows:
                service_rules[(row.get("service_id") or "").strip()] = row
        exception_rows = gtfs_rows(archive, "calendar_dates.txt")
        exceptions: dict[tuple[str, str], int] = {}
        if exception_rows is not None:
            for row in exception_rows:
                try:
                    exceptions[((row.get("service_id") or "").strip(), (row.get("date") or "").strip())] = int(row.get("exception_type") or 0)
                except ValueError:
                    continue

        active_services = set()
        for service_date in service_dates:
            date_key = service_date.strftime("%Y%m%d")
            weekday = service_date.weekday()
            for service_id, rule in service_rules.items():
                start = (rule.get("start_date") or "").strip()
                end = (rule.get("end_date") or "").strip()
                if start <= date_key <= end and (rule.get(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"][weekday]) or "0") == "1":
                    active_services.add((service_id, date_key))
            for (service_id, exception_date), exception_type in exceptions.items():
                if exception_date == date_key:
                    if exception_type == 1:
                        active_services.add((service_id, date_key))
                    elif exception_type == 2:
                        active_services.discard((service_id, date_key))

        trip_lookup = {}
        for trip in trips_rows:
            route_id = normalize_route_id(trip.get("route_id") or "")
            route = lookup_route(route_lookup, route_id)
            if not route or route.get("routeType") not in (1, 12):
                continue
            service_id = (trip.get("service_id") or "").strip()
            if any((service_id, d.strftime("%Y%m%d")) in active_services for d in service_dates):
                trip_lookup[(trip.get("trip_id") or "").strip()] = (route_id, route, service_id)

        # Resolve each trip's true first and last stops from stop_sequence.
        trip_endpoints = {}
        for time_row in times_rows:
            trip_key = (time_row.get("trip_id") or "").strip()
            stop_key = (time_row.get("stop_id") or "").strip()
            try:
                sequence = int(time_row.get("stop_sequence") or 0)
            except ValueError:
                continue
            if not trip_key or not stop_key:
                continue
            endpoint = trip_endpoints.get(trip_key)
            if endpoint is None:
                trip_endpoints[trip_key] = {"first": (sequence, stop_key), "last": (sequence, stop_key)}
            else:
                if sequence < endpoint["first"][0]:
                    endpoint["first"] = (sequence, stop_key)
                if sequence > endpoint["last"][0]:
                    endpoint["last"] = (sequence, stop_key)
        departures = []
        # Re-open stop_times.txt: the first pass above consumed its CSV iterator.
        for row in gtfs_rows(archive, "stop_times.txt"):
            trip_id = (row.get("trip_id") or "").strip()
            trip = trip_lookup.get(trip_id)
            if not trip:
                continue
            stop_id = (row.get("stop_id") or "").strip()
            time_text = (row.get("departure_time") or row.get("arrival_time") or "").strip()
            try:
                hours, minutes, seconds = (int(part) for part in time_text.split(":"))
            except (ValueError, AttributeError):
                continue
            if hours < 0 or minutes > 59 or seconds > 59:
                continue
            route_id, route, service_id = trip
            endpoints = trip_endpoints.get(trip_id, {})
            first_stop_id = endpoints.get("first", (0, ""))[1]
            last_stop_id = endpoints.get("last", (0, ""))[1]
            from_stop_name = stop_names.get(first_stop_id, "")
            to_stop_name = stop_names.get(last_stop_id, "")
            for service_date in service_dates:
                if (service_id, service_date.strftime("%Y%m%d")) not in active_services:
                    continue
                local_departure = datetime(
                    service_date.year, service_date.month, service_date.day,
                    tzinfo=sofia_tz
                ) + timedelta(hours=hours, minutes=minutes, seconds=seconds)
                timestamp = local_departure.astimezone(timezone.utc).timestamp()
                if now_utc.timestamp() - 30 <= timestamp <= window_end:
                    departures.append({
                        "stopId": stop_id,
                        "routeId": route_id,
                        "routeNumber": route.get("routeNumber") or "",
                        "mode": "metro",
                        "modeLabel": "Metro",
                        "tripId": trip_id,
                        "arrivalTime": int(timestamp),
                        "scheduled": True,
                        "stopName": stop_names.get(stop_id, ""),
                        "fromStopName": from_stop_name,
                        "toStopName": to_stop_name,
                    })
    departures.sort(key=lambda item: (item["stopId"], item["arrivalTime"]))
    # Keep a compact set of upcoming trains per station; duplicates are removed by trip/time.
    unique = {}
    for item in departures:
        key = (item["stopId"], item["tripId"], item["arrivalTime"])
        unique[key] = item
    return list(unique.values())


def build_arrivals() -> dict[str, Any]:
    """Decode official GTFS-Realtime trip updates into stop-level arrival predictions."""
    route_lookup = fetch_route_lookup()
    feed = gtfs_realtime_pb2.FeedMessage()
    feed.ParseFromString(fetch_bytes(URLS["trip_updates"]))
    now = int(datetime.now(timezone.utc).timestamp())
    arrivals: list[dict[str, Any]] = []
    for entity in feed.entity:
        if not message_has(entity, "trip_update"):
            continue
        update = entity.trip_update
        trip = update.trip
        route_id = normalize_route_id(trip.route_id or "")
        route = lookup_route(route_lookup, route_id) or {}
        route_type = route.get("routeType")
        mode = "metro" if route_type in (1, 12) else "tram" if route_type in (0, 5) else "trolley" if route_type == 11 else "bus" if route_type == 3 else "other"
        for stop_update in update.stop_time_update:
            stop_id = str(stop_update.stop_id or "")
            if not stop_id:
                continue
            event = None
            if message_has(stop_update, "arrival") and message_has(stop_update.arrival, "time"):
                event = stop_update.arrival
            elif message_has(stop_update, "departure") and message_has(stop_update.departure, "time"):
                event = stop_update.departure
            if event is None:
                continue
            timestamp = optional_number(event, "time")
            if timestamp is None or timestamp < now - 60 or timestamp > now + 7200:
                continue
            arrivals.append({
                "stopId": stop_id, "routeId": route_id, "routeNumber": route.get("routeNumber") or "",
                "mode": mode, "modeLabel": {"metro": "Metro", "tram": "Tram", "trolley": "Trolleybus", "bus": "Bus"}.get(mode, "Transit"),
                "tripId": str(trip.trip_id or ""), "arrivalTime": timestamp, "delaySeconds": optional_number(event, "delay"),
            })
    arrivals.extend(build_scheduled_metro_arrivals())
    arrivals.sort(key=lambda item: (item["stopId"], item["arrivalTime"]))
    return {
        "source": "Център за градска мобилност / Столична община",
        "generatedAt": utc_now(),
        "routeLookupAvailable": True,
        "routeRecords": len({key.upper() for key in route_lookup}),
        "count": len(arrivals),
        "arrivals": arrivals,
    }

def build_alerts() -> dict[str, Any]:
    feed = gtfs_realtime_pb2.FeedMessage()
    feed.ParseFromString(fetch_bytes(URLS["alerts"]))
    alerts: list[dict[str, Any]] = []
    for entity in feed.entity:
        if not message_has(entity, "alert"):
            continue
        alert = entity.alert
        periods = [
            {"start": optional_number(period, "start"), "end": optional_number(period, "end")}
            for period in alert.active_period
        ]
        informed = [
            {
                "routeId": normalize_route_id(item.route_id) if item.route_id else "",
                "stopId": str(item.stop_id or ""),
            }
            for item in alert.informed_entity
        ]
        alerts.append({
            "id": str(entity.id or f"alert-{len(alerts) + 1}"),
            "header": translation_text(alert.header_text) or "Съобщение за движението",
            "description": translation_text(alert.description_text),
            "cause": optional_number(alert, "cause"),
            "effect": optional_number(alert, "effect"),
            "activePeriods": periods,
            "informed": informed,
        })
    return {
        "count": len(alerts),
        "receivedAt": int(datetime.now(timezone.utc).timestamp() * 1000),
        "snapshotGeneratedAt": utc_now(),
        "alerts": alerts,
    }


def build_cycling() -> dict[str, Any]:
    geojson = fetch_json(URLS["cycling"])
    if geojson.get("type") != "FeatureCollection" or not isinstance(geojson.get("features"), list):
        raise RuntimeError("The cycling data service returned an unexpected format")
    return {
        "source": "Софияплан — изградена велосипедна мрежа",
        "dataAsOf": "2021-02-01",
        "count": len(geojson["features"]),
        "snapshotGeneratedAt": utc_now(),
        "geojson": geojson,
    }


def write_json(path: Path, value: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def validate_core_endpoint(name: str, data: dict[str, Any]) -> None:
    """Reject incomplete core snapshots before GitHub Pages can replace good data."""
    if name == "vehicles":
        vehicles = data.get("vehicles")
        if not isinstance(vehicles, list) or not vehicles:
            raise RuntimeError("Vehicle feed returned no usable vehicle positions")
        if not data.get("routeLookupAvailable") or not data.get("routeRecords"):
            raise RuntimeError("Official GTFS route lookup is unavailable; refusing to publish vehicles without line numbers")
        with_route = [item for item in vehicles if item.get("routeId")]
        numbered = sum(bool(item.get("routeNumber")) for item in with_route)
        if with_route and numbered / len(with_route) < 0.8:
            raise RuntimeError(f"Only {numbered}/{len(with_route)} vehicles have matched public line numbers")
    elif name == "arrivals":
        arrivals = data.get("arrivals")
        if not isinstance(arrivals, list) or not arrivals:
            raise RuntimeError("Arrival feed returned no upcoming arrivals")
        if not data.get("routeLookupAvailable") or not data.get("routeRecords"):
            raise RuntimeError("Official GTFS route lookup is unavailable; refusing to publish arrivals without line numbers")
        numbered = sum(bool(item.get("routeNumber")) for item in arrivals)
        if numbered / len(arrivals) < 0.8:
            raise RuntimeError(f"Only {numbered}/{len(arrivals)} upcoming arrivals have matched public line numbers")


def write_endpoint(name: str, build: Any) -> None:
    target = OUTPUT / "data" / f"{name}.json"
    try:
        data = build()
        if name in {"vehicles", "arrivals"}:
            validate_core_endpoint(name, data)
        write_json(target, data)
        count = data.get("count", len(data.get("vehicles", [])))
        print(f"{name}: saved {count} records")
    except Exception as error:
        # Never deploy an error-shaped core endpoint: abort this build so the
        # last known-good Pages snapshot stays online until feeds recover.
        if name in {"vehicles", "arrivals"}:
            print(f"{name}: CORE DATA VALIDATION FAILED: {error}", file=sys.stderr)
            raise RuntimeError(f"Refusing to publish an incomplete {name} snapshot") from error
        failure = {
            "error": str(error),
            "source": {"cycling": "SofiaPlan ArcGIS", "stops": "Sofia Traffic static GTFS"}.get(name, "Sofia Traffic GTFS-Realtime"),
            "checkedAt": utc_now(),
            "hint": "No sample positions are shown. The next scheduled GitHub Actions run will try again.",
        }
        write_json(target, failure)
        print(f"{name}: {failure['error']}", file=sys.stderr)


def build_site(assets_only: bool = False) -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name in STATIC_FILES:
        source = ROOT / name
        if not source.is_file():
            raise FileNotFoundError(f"Required site asset is missing: {source}")
        target = OUTPUT / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(source.read_bytes())

    (OUTPUT / "config.js").write_text(
        "window.SOFIA_MOTION_CONFIG = { mode: 'pages' };\n",
        encoding="utf-8",
    )
    (OUTPUT / ".nojekyll").write_text("", encoding="utf-8")

    if assets_only:
        message = {
            "error": "Live data has not been generated yet. Run the GitHub Actions workflow to fetch the latest Sofia feed.",
            "checkedAt": utc_now(),
        }
        for name in ("vehicles", "arrivals", "alerts", "cycling", "stops", "planner"):
            write_json(OUTPUT / "data" / f"{name}.json", message)
        print(f"Static assets prepared in {OUTPUT} (without fetching upstream data).")
        return

    write_endpoint("vehicles", build_vehicles)
    write_endpoint("arrivals", build_arrivals)
    write_endpoint("alerts", build_alerts)
    write_endpoint("cycling", build_cycling)
    write_endpoint("stops", build_stops)
    write_endpoint("planner", build_planner)
    print(f"Static site and data snapshots built in {OUTPUT}.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build the static Sofia Motion website.")
    parser.add_argument("--assets-only", action="store_true", help="copy static files without requesting upstream feeds")
    args = parser.parse_args()
    build_site(assets_only=args.assets_only)


if __name__ == "__main__":
    main()
