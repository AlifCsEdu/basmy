#!/usr/bin/env python3
"""
Generate `stops.json` and `routes.json` for Bas.my dataset folders that only
contain CSV scaffolding. This allows the newer cities to participate in the
local dataset and Supabase seeding flows until richer extracts are available.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Iterable, List


DATA_ROOT = Path(__file__).resolve().parent.parent / "city_data(new)"

# Reserve non-overlapping numeric ranges so generated stop IDs stay unique and
# remain parseable by ingest scripts that strip non-digits.
STOP_ID_BASE: Dict[str, int] = {
    "ipoh": 81000000,
    "melaka": 82000000,
    "seremban": 83000000,
}


@dataclass(frozen=True)
class StopKey:
    """Key for deduplicating stops coming from multiple routes."""

    name: str
    latitude: float
    longitude: float


def normalise_name(value: str) -> str:
    return " ".join(value.strip().split())


def parse_float(value: str) -> float | None:
    value = value.strip()
    if not value:
        return None
    try:
        return float(value)
    except ValueError:
        return None


def load_schedule_titles(city_dir: Path) -> Dict[str, str]:
    schedules_path = city_dir / "schedules.json"
    if not schedules_path.exists():
        return {}

    mapping: Dict[str, str] = {}
    try:
        with schedules_path.open("r", encoding="utf-8") as handle:
            schedules = json.load(handle)
    except json.JSONDecodeError as exc:
        print(f"[warn] Failed to parse schedules for {city_dir.name}: {exc}", file=sys.stderr)
        return {}

    for entry in schedules:
        code = (entry.get("route_code") or "").strip()
        if not code:
            continue
        title = normalise_name(entry.get("title") or "")
        cleaned = title
        prefix = code.upper()
        if cleaned.upper().startswith(prefix):
            # Trim the repeated code if it is prefixed in the title.
            cleaned = normalise_name(cleaned[len(prefix) :].lstrip("- "))
        mapping[code] = cleaned or code
    return mapping


def discover_targets(root: Path) -> List[str]:
    candidates: List[str] = []
    for entry in sorted(root.iterdir()):
        if not entry.is_dir():
            continue
        if not (entry / "stops.csv").exists():
            continue
        has_json = (entry / "stops.json").exists() and (entry / "routes.json").exists()
        if not has_json:
            candidates.append(entry.name)
    return candidates


def generate_city(city_slug: str, root: Path, force: bool = False) -> None:
    city_dir = root / city_slug
    if not city_dir.exists():
        raise FileNotFoundError(f"City directory not found: {city_dir}")

    stops_csv = city_dir / "stops.csv"
    if not stops_csv.exists():
        raise FileNotFoundError(f"No stops.csv found for {city_slug}")

    routes_json = city_dir / "routes.json"
    stops_json = city_dir / "stops.json"
    if not force and routes_json.exists() and stops_json.exists():
        print(f"[skip] {city_slug}: JSON already present (use --force to overwrite)")
        return

    schedule_titles = load_schedule_titles(city_dir)

    stop_base = STOP_ID_BASE.get(city_slug, 90000000)
    next_stop_id = 1
    stops_by_key: Dict[StopKey, Dict[str, object]] = {}
    stop_id_by_key: Dict[StopKey, str] = {}

    route_sequences: Dict[str, List[str]] = defaultdict(list)
    discarded_rows = 0

    with stops_csv.open("r", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            route_code = normalise_name(row.get("Route", ""))
            stop_name = normalise_name(row.get("Stop Name", ""))
            lat = parse_float(row.get("Latitude", ""))
            lon = parse_float(row.get("Longitude", ""))

            if not route_code or not stop_name or lat is None or lon is None:
                discarded_rows += 1
                continue

            # Round coordinates to reduce floating noise while keeping precision.
            lat = round(lat, 7)
            lon = round(lon, 7)
            key = StopKey(stop_name.upper(), lat, lon)

            if key not in stop_id_by_key:
                stop_id = str(stop_base + next_stop_id)
                next_stop_id += 1
                stop_id_by_key[key] = stop_id
                stops_by_key[key] = {
                    "stop_id": stop_id,
                    "name": stop_name,
                    "latitude": lat,
                    "longitude": lon,
                    "routes": set(),  # type: ignore[arg-type]
                }

            stop_id = stop_id_by_key[key]
            stop_entry = stops_by_key[key]
            stop_entry["routes"].add(route_code)  # type: ignore[index]
            route_sequences[route_code].append(stop_id)

    if not route_sequences:
        raise ValueError(f"No usable route rows found in {stops_csv}")

    stops_payload = []
    for record in sorted(stops_by_key.values(), key=lambda x: int(x["stop_id"])):  # type: ignore[index]
        routes = sorted(record["routes"])  # type: ignore[index]
        stops_payload.append(
            {
                "stop_id": record["stop_id"],  # type: ignore[index]
                "name": record["name"],  # type: ignore[index]
                "latitude": record["latitude"],  # type: ignore[index]
                "longitude": record["longitude"],  # type: ignore[index]
                "routes": routes,
            }
        )

    routes_payload = []
    for route_code in sorted(route_sequences.keys()):
        stop_ids = route_sequences[route_code]
        if not stop_ids:
            continue
        route_id = f"{city_slug.upper()}_{route_code.upper()}"
        route_name = schedule_titles.get(route_code, route_code)

        outbound = []
        for sequence, stop_id in enumerate(stop_ids, start=1):
            stop_entry = next(record for record in stops_payload if record["stop_id"] == stop_id)
            outbound.append(
                {
                    "stop_id": stop_id,
                    "sequence": sequence,
                    "direction": "outbound",
                    "stop_name": stop_entry["name"],
                    "latitude": stop_entry["latitude"],
                    "longitude": stop_entry["longitude"],
                }
            )

        inbound = []
        if len(outbound) > 1:
            for sequence, stop in enumerate(reversed(outbound), start=1):
                inbound.append(
                    {
                        "stop_id": stop["stop_id"],
                        "sequence": sequence,
                        "direction": "inbound",
                        "stop_name": stop["stop_name"],
                        "latitude": stop["latitude"],
                        "longitude": stop["longitude"],
                    }
                )

        routes_payload.append(
            {
                "route_id": route_id,
                "route_code": route_code,
                "name": route_name,
                "stops": outbound + inbound,
            }
        )

    with stops_json.open("w", encoding="utf-8") as handle:
        json.dump(stops_payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")

    with routes_json.open("w", encoding="utf-8") as handle:
        json.dump(routes_payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")

    total_stops = len(stops_payload)
    total_routes = len(routes_payload)
    print(
        f"[ok] {city_slug}: generated {total_routes} routes and {total_stops} stops"
        + (f" ({discarded_rows} discarded CSV rows)" if discarded_rows else "")
    )


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=DATA_ROOT, help="Path to the city_data(new) directory.")
    parser.add_argument("--city", action="append", dest="cities", help="City slug to generate (can be repeated).")
    parser.add_argument("--force", action="store_true", help="Overwrite existing JSON files if present.")
    args = parser.parse_args(list(argv) if argv is not None else None)

    root = args.root.resolve()
    if not root.exists():
        parser.error(f"Data root does not exist: {root}")

    targets = args.cities or discover_targets(root)
    if not targets:
        print("[info] Nothing to do - all city folders already have JSON files.")
        return 0

    for slug in targets:
        try:
            generate_city(slug, root, force=args.force)
        except Exception as exc:  # noqa: BLE001
            print(f"[error] Failed to generate data for {slug}: {exc}", file=sys.stderr)
            return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
