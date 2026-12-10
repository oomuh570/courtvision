"""
Reads an official NBA injury report PDF and returns each listed player's status (T037).

Usage (from the backend folder):
    python3 injuries.py report.pdf

Output: JSON with player names as "First Last" and their status, for example:
    {"Tyrese Haliburton": "Out", "Derrick Jones Jr.": "Questionable"}

Install the PDF reader once:
    pip3 install pypdf
"""
import json
import re
import sys

from pypdf import PdfReader

# Matches "Last, First Status" after whitespace is normalized, e.g. "Awaka, Tobe Out"
# The last name is the single word before the comma (plus Jr./Sr./II/III/IV), so
# team names in front of it are not captured.
PLAYER_LINE = re.compile(
    r"(?<![A-Za-z])([A-Za-z'.\-]+(?: Jr\.| Sr\.| II| III| IV)?), "
    r"([A-Z][A-Za-z'.\-]*(?: [A-Z][A-Za-z'.\-]*)*?)\s+"
    r"(Out|Questionable|Doubtful|Probable|Available)\b"
)


def read_pdf_text(path):
    reader = PdfReader(path)
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def parse_injuries(text):
    # The PDF text has one word per line, so collapse all whitespace into single spaces
    flat = " ".join(text.split())
    injuries = {}
    for match in PLAYER_LINE.finditer(flat):
        last, first, status = match.group(1), match.group(2), match.group(3)
        injuries[f"{first} {last}"] = status
    return injuries


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 injuries.py path/to/report.pdf", file=sys.stderr)
        sys.exit(1)
    report = parse_injuries(read_pdf_text(sys.argv[1]))
    print(f"Found {len(report)} players in the report", file=sys.stderr)
    print(json.dumps(report, indent=2))