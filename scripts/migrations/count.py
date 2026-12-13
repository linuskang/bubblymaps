import argparse
import json
import sys
from pathlib import Path
from typing import Any

from scripts.migrations.transform import iter_json_array


def count_rows(input_path: Path) -> int:
    count = 0
    for count, record in enumerate(iter_json_array(input_path), start=1):
        if not isinstance(record, dict):
            raise ValueError(f"record {count} must be a JSON object")
    return count


def main() -> int:
    default_input = Path(__file__).resolve().parent / "data" / "input.json"
    parser = argparse.ArgumentParser(
        description="Count bubbler rows in a V1 or V2 JSON array."
    )
    parser.add_argument("input", nargs="?", type=Path, default=default_input)
    args = parser.parse_args()

    try:
        count = count_rows(args.input)
    except (OSError, UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print(f"Counted {count} rows in {args.input}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
