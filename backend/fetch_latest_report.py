"""
Downloads the newest NBA injury report and saves the injured players (T037).

The NBA publishes reports as PDFs named by date and time, every 15 minutes, e.g.
    Injury-Report_2025-12-03_01PM.pdf
This script tries the most recent 15-minute times (Eastern time), newest first,
until one downloads. It then parses the PDF and writes data/injuries.json.

Run from the backend folder:
    python3 fetch_latest_report.py
"""
import json
import sys
import urllib.error
import urllib.request
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from injuries import parse_injuries, read_pdf_text

BASE_URL = "https://ak-static.cms.nba.com/referee/injury/"
DATA_DIR = Path(__file__).parent / "data"
PDF_PATH = DATA_DIR / "injury_report.pdf"
JSON_PATH = DATA_DIR / "injuries.json"
EASTERN = ZoneInfo("America/New_York")
LOOKBACK_HOURS = 24


def candidate_names(now_et):
    """Yields report file names from the most recent 15-minute mark backwards."""
    latest = now_et.replace(minute=(now_et.minute // 15) * 15, second=0, microsecond=0)
    for step in range(LOOKBACK_HOURS * 4 + 1):
        ts = latest - timedelta(minutes=15 * step)
        yield f"Injury-Report_{ts:%Y-%m-%d}_{ts:%I_%M%p}.pdf"


def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return response.read()
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError):
        return None


REFRESH_SECONDS = 60 * 60  # refresh the injury report at most once an hour


def fetch_latest_report():
    """Downloads the newest report and rewrites injuries.json from it.
    Skips the download if the saved data is less than an hour old."""
    if JSON_PATH.exists() and time.time() - JSON_PATH.stat().st_mtime < REFRESH_SECONDS:
        return None
    for name in candidate_names(datetime.now(EASTERN)):
        data = download(BASE_URL + name)
        if data and data[:4] == b"%PDF":
            DATA_DIR.mkdir(exist_ok=True)
            PDF_PATH.write_bytes(data)
            players = parse_injuries(read_pdf_text(PDF_PATH))
            JSON_PATH.write_text(
                json.dumps({"report": name, "players": players}, indent=2)
            )
            return name
    return None


def load_injuries():
    """Returns {"Player Name": "Out", ...} from the last fetch, or {} if there is none."""
    if not JSON_PATH.exists():
        return {}
    return json.loads(JSON_PATH.read_text()).get("players", {})


if __name__ == "__main__":
    report_name = fetch_latest_report()
    if report_name is None:
        print("No injury report found in the last 6 hours. No injuries applied.", file=sys.stderr)
        DATA_DIR.mkdir(exist_ok=True)
        JSON_PATH.write_text(json.dumps({"report": None, "players": {}}, indent=2))
        sys.exit(0)

    players = parse_injuries(read_pdf_text(PDF_PATH))
    DATA_DIR.mkdir(exist_ok=True)
    JSON_PATH.write_text(json.dumps({"report": report_name, "players": players}, indent=2))
    print(f"Downloaded {report_name}: {len(players)} players listed", file=sys.stderr)
