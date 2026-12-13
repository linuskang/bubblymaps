import argparse
import json
import os
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

from scripts.migrations.transform import iter_json_array


BATCH_SIZE = 500
COLUMNS = (
    "id",
    "name",
    "createdAt",
    "updatedAt",
    "lat",
    "lng",
    "addedBy",
    "image",
    "description",
    "maintainer",
    "region",
    "amenities",
    "approved",
)
TIMESTAMP_COLUMNS = {"createdAt", "updatedAt"}


def parse_datetime(value: str) -> datetime:
    return datetime.fromisoformat(value.strip().replace("Z", "+00:00"))


def validate_record(record: Any, index: int, seen_ids: set[int]) -> None:
    def fail(field: str, requirement: str) -> None:
        raise ValueError(f"record {index}: {field} {requirement}")

    if not isinstance(record, dict):
        fail("must be", "a JSON object")

    record_id = record.get("id")
    if isinstance(record_id, bool) or not isinstance(record_id, int) or record_id < 1:
        fail("id", "must be a positive integer")
    if record_id in seen_ids:
        fail("id", f"duplicates {record_id}")
    seen_ids.add(record_id)

    if not isinstance(record.get("name"), str) or not record["name"].strip():
        fail("name", "must be a non-empty string")

    for field in ("createdAt", "updatedAt"):
        value = record.get(field)
        if not isinstance(value, str) or not value.strip():
            fail(field, "must be a valid datetime string")
        try:
            parse_datetime(value)
        except ValueError as exc:
            raise ValueError(
                f"record {index}: {field} must be a valid datetime string"
            ) from exc

    for field in ("lat", "lng"):
        value = record.get(field)
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            fail(field, "must be a finite number")
        if value != value or value in (float("inf"), float("-inf")):
            fail(field, "must be a finite number")

    if not isinstance(record.get("addedBy"), str) or not record["addedBy"].strip():
        fail("addedBy", "must be a non-empty string")

    for field in ("image", "description", "maintainer", "region"):
        if record.get(field) is not None and not isinstance(record[field], str):
            fail(field, "must be a string or null")

    amenities = record.get("amenities")
    if not isinstance(amenities, list) or not all(
        isinstance(amenity, str) for amenity in amenities
    ):
        fail("amenities", "must be an array of strings")

    if not isinstance(record.get("approved"), bool):
        fail("approved", "must be a boolean")


def validate_file(input_path: Path) -> int:
    seen_ids: set[int] = set()
    count = 0
    for count, record in enumerate(iter_json_array(input_path), start=1):
        validate_record(record, count, seen_ids)
    return count


def insert_batch(cursor: Any, records: list[dict[str, Any]]) -> None:
    columns = ", ".join(f'"{column}"' for column in COLUMNS)
    row_placeholder = f"({', '.join(['%s'] * len(COLUMNS))})"
    placeholders = ", ".join([row_placeholder] * len(records))
    values = [
        parse_datetime(record[column])
        if column in TIMESTAMP_COLUMNS
        else record[column]
        for record in records
        for column in COLUMNS
    ]
    cursor.execute(
        f'INSERT INTO "public"."Bubbler" ({columns}) VALUES {placeholders}',
        values,
    )


def push_records(
    input_path: Path, expected_count: int, database_url: str
) -> None:
    try:
        import psycopg
    except ImportError as exc:
        raise RuntimeError(
            "Missing Python database dependencies. Install them with "
            "`py -3 -m pip install -r migrations\\requirements.txt`."
        ) from exc

    try:
        with psycopg.connect(database_url) as connection:
            with connection.cursor() as cursor:
                seen_ids: set[int] = set()
                batch = []
                loaded = 0
                for index, record in enumerate(
                    iter_json_array(input_path), start=1
                ):
                    validate_record(record, index, seen_ids)
                    batch.append(record)
                    if len(batch) == BATCH_SIZE:
                        insert_batch(cursor, batch)
                        loaded += len(batch)
                        batch.clear()
                        print(f"Loaded {loaded:,} / {expected_count:,} rows")

                if batch:
                    insert_batch(cursor, batch)
                    loaded += len(batch)
                    print(f"Loaded {loaded:,} / {expected_count:,} rows")
                if loaded != expected_count:
                    raise RuntimeError(
                        f"Input changed after validation: expected "
                        f"{expected_count} rows, read {loaded}"
                    )

                cursor.execute(
                    """
                    SELECT setval(
                        pg_get_serial_sequence('"public"."Bubbler"', 'id'),
                        COALESCE(MAX("id"), 1),
                        COUNT(*) > 0
                    )
                    FROM "public"."Bubbler"
                    """
                )
    except psycopg.Error as exc:
        raise RuntimeError(f"Database push failed: {exc}") from exc


def main() -> int:
    data_dir = Path(__file__).resolve().parent / "data"
    parser = argparse.ArgumentParser(
        description="Validate or push V2 bubbler records to PostgreSQL."
    )
    parser.add_argument(
        "input",
        nargs="?",
        type=Path,
        default=data_dir / "output.json",
        help="V2 JSON file (defaults to migrations/data/output.json)",
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Insert the records into the configured database",
    )
    args = parser.parse_args()

    try:
        count = validate_file(args.input)
        print(f"Validated {count:,} rows from {args.input}")

        if not args.apply:
            print("Dry run only. Re-run with --apply to insert these records.")
            return 0
        if not count:
            print("No rows to insert.")
            return 0

        from dotenv import load_dotenv

        project_root = Path(__file__).resolve().parent.parent
        load_dotenv(project_root / ".env")
        database_url = os.environ.get("DATABASE_URL")
        if not database_url:
            raise ValueError("DATABASE_URL is not set in the project .env file")

        push_records(args.input, count, database_url)
    except (OSError, ValueError, RuntimeError, ImportError, json.JSONDecodeError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print(f"Inserted {count:,} rows successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
