"""
Downloads game_logs.csv from S3 when S3_BUCKET is set.
If S3 isn't configured or the download fails, the local copy in data/ is used.
"""
import os
import sys

import boto3

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
LOCAL_FILE = os.path.join(BASE_DIR, "data", "game_logs.csv")
S3_KEY = os.environ.get("S3_GAME_LOG_KEY", "game_logs.csv")

_downloaded = False  # download at most once per running server


def ensure_game_logs():
    """Makes sure the game log is on disk and returns its path."""
    global _downloaded
    bucket = os.environ.get("S3_BUCKET")
    if not bucket or _downloaded:
        return LOCAL_FILE

    try:
        os.makedirs(os.path.dirname(LOCAL_FILE), exist_ok=True)
        client = boto3.client(
            "s3", region_name=os.environ.get("AWS_REGION", "us-east-2")
        )
        client.download_file(bucket, S3_KEY, LOCAL_FILE)
        _downloaded = True
        print(f"Downloaded {S3_KEY} from S3", file=sys.stderr)
    except Exception as error:  # fall back to the local copy
        print(f"Could not download from S3, using local copy: {error}", file=sys.stderr)
    return LOCAL_FILE