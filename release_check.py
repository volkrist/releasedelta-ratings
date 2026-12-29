#!/usr/bin/env python3
"""ReleaseDelta CLI. Python 3.9+. Local by default. Run with --help for options."""
import argparse
import csv
import http.client
import io
import json
import os
from pathlib import Path
import re
import sys

HOST = "releasedelta-app-review-analytics.p.rapidapi.com"
LIMIT = 4 * 1024 * 1024
PRIVATE = re.compile(r"@|https?://|(?:\d[ .()-]?){8}|\b(?:bearer |sk-|api[_ -]?key|password|token=)", re.I)
DEMO = """review_id,version,rating,text
a,2.4,4,Quick to start
b,2.4,2,Too many ads
c,2.4,5,Great
d,2.4,5,Works offline
e,2.4,4,Easy to use
f,2.5,1,Crashes on startup
g,2.5,2,Вылетает после обновления
h,2.5,1,로그인 오류
i,2.5,5,Great
j,2.5,4,Works offline
"""


def prepare(source, before, after):
    if not before or not after or before == after:
        raise ValueError("Select two different version strings.")
    if len(source.encode("utf-8")) > 16 * 1024 * 1024:
        raise ValueError("CSV exceeds 16 MiB.")
    rows = csv.DictReader(io.StringIO(source.lstrip("\ufeff"), newline=""), strict=True)
    fields = rows.fieldnames or []
    if len(set(fields)) != len(fields) or not {"version", "rating", "text"} <= set(fields):
        raise ValueError("Expected unique headers including version,rating,text.")
    result = {"baseline": [], "current": []}
    seen = set()
    scope = {}
    blocked = 0
    for row in rows:
        n = rows.line_num
        if None in row or None in row.values():
            raise ValueError(f"Check column count at line {n}.")
        for field in ("app", "app_id", "appId", "store", "country", "market", "language"):
            if field in row and row[field].strip() != scope.setdefault(field, row[field].strip()):
                raise ValueError(f"Mixed {field} values. Select a single comparison scope.")
        version = row["version"].strip()
        if version not in (before, after):
            raise ValueError(f"Unexpected version at line {n}. Use just the two releases.")
        if "review_id" in row:
            key = row["review_id"].strip()
            if not key or key in seen:
                raise ValueError(f"Missing or repeated review_id at line {n}. Resolve edits first.")
            seen.add(key)
        value, text = row["rating"].strip(), row["text"].strip()
        if value not in ("1", "2", "3", "4", "5") or len(text.encode("utf-16-le")) > 20000:
            raise ValueError(f"Invalid rating or text longer than 10,000 UTF-16 units at line {n}.")
        if PRIVATE.search(text):
            blocked += 1
        group = result["baseline" if version == before else "current"]
        group.append({"rating": int(value), "text": text})
        if len(group) > 5000:
            raise ValueError("Limit is 5,000 reviews per release.")
    if not all(result.values()):
        raise ValueError("Include reviews from both releases.")
    if len(encode(result)) > LIMIT:
        raise ValueError("JSON exceeds 4 MiB.")
    return result, blocked


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")


def request_once(data):
    key = os.getenv("RAPIDAPI_KEY", "").strip()
    if not key or not key.isascii() or not key.isprintable():
        raise ValueError("Set RAPIDAPI_KEY in your local secret manager for live mode.")
    client = http.client.HTTPSConnection(HOST, timeout=30)
    try:
        client.request("POST", "/v1/compare", body=encode(data), headers={
            "Content-Type": "application/json", "X-RapidAPI-Host": HOST, "X-RapidAPI-Key": key})
        reply = client.getresponse()
        if reply.status != 200:
            tip = {401: "Check your local credential.", 403: "Check API access.",
                   429: "Check the remaining plan quota."}.get(reply.status, "Check the API dashboard.")
            raise ValueError(f"HTTP {reply.status}. {tip} No retry was made.")
        raw = reply.read(512001)
        if len(raw) > 512000:
            raise ValueError("Unexpected response size.")
        return json.loads(raw)
    finally:
        client.close()


def report(data, response=None):
    lines = ["# ReleaseDelta | Release check", "",
             "Source: " + ("RapidAPI" if response is not None else "Local counts only"), "",
             "| Release | Reviews | Mean stars | 1–2 stars | Share |",
             "| --- | ---: | ---: | ---: | ---: |"]
    rates = []
    for name, group in data.items():
        n = len(group)
        low = sum(row["rating"] <= 2 for row in group)
        rates.append(100 * low / n)
        mean = sum(row["rating"] for row in group) / n
        lines.append(f"| {name.title()} | {n} | {mean:.2f} | {low} | {rates[-1]:.1f}% |")
    lines += ["", f"Low-rating share changed by {rates[1]-rates[0]:+.1f} percentage points."]
    if min(map(len, data.values())) < 30:
        lines.append("Small sample. Check individual cases before drawing conclusions.")
    if response is not None:
        for name, group in data.items():
            if response[name]["reviews"] != len(group):
                raise ValueError("API and local review counts differ. Check the input.")
        lines += ["", "## Topics to check", ""]
        increases = sorted((x for x in response["issues"] if x["changePoints"] > 0),
                           key=lambda x: -x["changePoints"])
        for item in increases:
            topic = re.sub(r"[^\w /-]", "", item["topic"])[:60]
            lines.append(f"- [ ] {topic} | {item['before']:d} → {item['now']:d} low reviews "
                         f"({item['changePoints']:+.2f} pp)")
        if not increases:
            lines.append("No tracked topic increased.")
        lines += ["", "Rates use all reviews in each group. Topics may overlap."]
    return "\n".join(lines)


def main():
    p = argparse.ArgumentParser(description="Compare one app, store and country. Input must be anonymized.")
    p.add_argument("csv", nargs="?", help="UTF-8 CSV file. Omit for an offline sample.")
    p.add_argument("--before", help="Baseline version as written in the CSV")
    p.add_argument("--after", help="Current version as written in the CSV")
    p.add_argument("--send", action="store_true", help="Send ratings and text to RapidAPI in one request using your plan")
    p.add_argument("--anonymized", action="store_true", help="Confirm that you checked and removed private data")
    args = p.parse_args()
    if args.csv:
        path = Path(args.csv)
        if not path.is_file() or path.stat().st_size > 16 * 1024 * 1024:
            raise ValueError("Use a regular CSV file up to 16 MiB.")
        data, blocked = prepare(path.read_bytes().decode("utf-8-sig"), args.before, args.after)
    else:
        if args.send or args.before or args.after:
            raise ValueError("Supply a CSV file for these options. Demo is always offline.")
        data, blocked = prepare(DEMO, "2.4", "2.5")
    if blocked:
        print(f"Check {blocked} row(s) for private details, links or identifiers. Sending disabled.", file=sys.stderr)
    if args.send and (blocked or not args.anonymized):
        raise ValueError("Remove sensitive data, review all text and confirm with --anonymized.")
    if args.send and not any(row["text"] for group in data.values() for row in group):
        raise ValueError("No text to analyze. Use local mode for ratings only.")
    output = report(data, request_once(data) if args.send else None)
    sys.stdout.buffer.write((output + "\n").encode("utf-8"))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, csv.Error) as exc:
        if isinstance(exc, json.JSONDecodeError):
            print("Unexpected API response. Check usage before retrying.", file=sys.stderr)
        elif isinstance(exc, UnicodeError):
            print("Check UTF-8 encoding.", file=sys.stderr)
        else:
            print(str(exc), file=sys.stderr)
        sys.exit(1)
    except (OSError, http.client.HTTPException, KeyError, TypeError, AttributeError, OverflowError):
        sys.exit("Check file access, connection and API response. No automatic retry. Verify usage before rerunning.")
