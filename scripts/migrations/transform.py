import argparse
import csv
import json
import math
import os
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator


def iter_json_array(input_path: Path) -> Iterator[Any]:
    with input_path.open("r", encoding="utf-8-sig") as source:
        buffer = source.read(64 * 1024)
        position = 0
        at_end = not buffer
        decoder = json.JSONDecoder()

        def read_more() -> None:
            nonlocal buffer, at_end
            chunk = source.read(64 * 1024)
            if chunk:
                buffer += chunk
            else:
                at_end = True

        while position == len(buffer) and not at_end:
            read_more()
        while position < len(buffer) and buffer[position].isspace():
            position += 1
        if position == len(buffer) or buffer[position] != "[":
            raise ValueError("input JSON must be an array of records")
        position += 1
        first_record = True

        while True:
            while True:
                while position < len(buffer) and buffer[position].isspace():
                    position += 1
                if position < len(buffer) or at_end:
                    break
                read_more()

            if position == len(buffer):
                raise ValueError("input JSON array is not closed")

            if first_record:
                if buffer[position] == "]":
                    position += 1
                    break
            else:
                if buffer[position] == "]":
                    position += 1
                    break
                if buffer[position] != ",":
                    raise ValueError("expected a comma between input records")
                position += 1
                while True:
                    while position < len(buffer) and buffer[position].isspace():
                        position += 1
                    if position < len(buffer) or at_end:
                        break
                    read_more()
                if position == len(buffer):
                    raise ValueError("input JSON array is not closed")

            while True:
                try:
                    record, end = decoder.raw_decode(buffer, position)
                    break
                except json.JSONDecodeError:
                    if at_end:
                        raise
                    read_more()

            yield record
            buffer = buffer[end:]
            position = 0
            first_record = False

        while True:
            while position < len(buffer) and buffer[position].isspace():
                position += 1
            if position < len(buffer):
                raise ValueError("unexpected data after input JSON array")
            if at_end:
                break
            buffer = ""
            position = 0
            read_more()


def parse_amenities(value: Any) -> list[str]:
    if isinstance(value, list):
        if not all(isinstance(item, str) for item in value):
            raise ValueError("amenities must contain only strings")
        return value

    if not isinstance(value, str):
        raise ValueError("amenities must be a list or PostgreSQL array string")

    value = value.strip()
    if value == "{}":
        return []
    if not (value.startswith("{") and value.endswith("}")):
        raise ValueError(f"invalid amenities array: {value!r}")

    contents = value[1:-1]
    if not contents:
        return []

    try:
        return next(
            csv.reader(
                [contents],
                delimiter=",",
                quotechar='"',
                escapechar="\\",
                strict=True,
            )
        )
    except csv.Error as exc:
        raise ValueError(f"invalid amenities array: {value!r}") from exc


def added_by(record: dict[str, Any]) -> str:
    value = record.get("addedByUserId")
    if value is None or (isinstance(value, str) and not value.strip()):
        return "anonymous contributor"
    if not isinstance(value, str):
        raise ValueError("addedByUserId must be a string")
    return value


def coordinate(record: dict[str, Any], key: str) -> float:
    value = record.get(key)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{key} must be a number")
    result = float(value)
    if not math.isfinite(result):
        raise ValueError(f"{key} must be finite")
    return result


def timestamp(record: dict[str, Any], key: str) -> str:
    value = record.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{key} must be a non-empty datetime string")
    try:
        parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError(f"{key} must be a valid ISO-8601 datetime string") from exc
    return parsed.isoformat()


def optional_string(record: dict[str, Any], key: str) -> str | None:
    value = record.get(key)
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise ValueError(f"{key} must be a string or null")
    return value


def transform_record(
    record: Any, index: int, missing_name_number: int | None = None
) -> dict[str, Any]:
    if not isinstance(record, dict):
        raise ValueError(f"record {index} must be a JSON object")

    try:
        name = record.get("name")
        if name is None or (isinstance(name, str) and not name.strip()):
            if missing_name_number is None:
                raise ValueError("name must be a non-empty string")
            name = f"Bubbler {missing_name_number}"
        elif not isinstance(name, str):
            raise ValueError("name must be a non-empty string")

        approved = record.get("approved", False)
        if not isinstance(approved, bool):
            raise ValueError("approved must be a boolean")

        try:
            amenities = parse_amenities(record.get("amenities", []))
        except ValueError as exc:
            print(
                f"Warning: record {index}: {exc}; using empty amenities",
                file=sys.stderr,
            )
            amenities = []

        return {
            "id": index,
            "name": name,
            "createdAt": timestamp(record, "createdAt"),
            "updatedAt": timestamp(record, "updatedAt"),
            "lat": coordinate(record, "latitude"),
            "lng": coordinate(record, "longitude"),
            "addedBy": added_by(record),
            "image": optional_string(record, "image"),
            "description": optional_string(record, "description"),
            "maintainer": optional_string(record, "maintainer"),
            "region": optional_string(record, "region"),
            "amenities": amenities,
            "approved": approved,
        }
    except ValueError as exc:
        raise ValueError(f"record {index}: {exc}") from exc


def transform(input_path: Path, output_path: Path) -> int:
    if input_path.resolve() == output_path.resolve():
        raise ValueError("input and output paths must be different")

    temporary_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            newline="\n",
            dir=output_path.parent,
            prefix=f".{output_path.name}.",
            suffix=".tmp",
            delete=False,
        ) as output_file:
            temporary_path = Path(output_file.name)
            output_file.write("[\n")
            count = 0
            missing_name_count = 0
            for count, record in enumerate(iter_json_array(input_path), start=1):
                fallback_name_number = None
                if isinstance(record, dict):
                    name = record.get("name")
                    if name is None or (
                        isinstance(name, str) and not name.strip()
                    ):
                        missing_name_count += 1
                        fallback_name_number = missing_name_count

                transformed = transform_record(
                    record, count, fallback_name_number
                )
                if count > 1:
                    output_file.write(",\n")
                serialized = json.dumps(transformed, indent=2, ensure_ascii=False)
                output_file.write(
                    "\n".join(f"  {line}" for line in serialized.splitlines())
                )
                print(f"Transformed bubbler {transformed['id']} (record {count})")
            if count:
                output_file.write("\n")
            output_file.write("]\n")

        os.replace(temporary_path, output_path)
        temporary_path = None
        return count
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def main() -> int:
    data_dir = Path(__file__).resolve().parent / "data"
    parser = argparse.ArgumentParser(
        description="Transform V1 Bubbly Maps data into the V2 schema."
    )
    parser.add_argument("input", nargs="?", type=Path, default=data_dir / "input.json")
    parser.add_argument("output", nargs="?", type=Path, default=data_dir / "output.json")
    args = parser.parse_args()

    try:
        count = transform(args.input, args.output)
    except (OSError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print(f"Transformed {count} records to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
