#!/bin/sh
# pipeline/refresh_hr.sh RAW_FOLDER MODEL_FOLDER [book …]
# The Croatian library (see refresh.sh): imports the named books, or all, from the scans in RAW_FOLDER/hr and brings everything that depends on them up to date.
set -e
cd "$(dirname "$0")/.."
RAW=$1; MODEL=$2; shift 2
PY=${PYTHON:-python3}
[ "$1" = "-" ] || $PY pipeline/hr_import.py "$RAW" "$@"        # "-": keep the texts as they are
$PY pipeline/hr_catalog.py
EDITION=hr node site/dump.mjs > "$RAW/hr/passages.jsonl"
$PY pipeline/hr_embed.py "$MODEL" "$RAW/hr/passages.jsonl" "$RAW/hr/vectors-cache.npz" "$RAW/hr/vectors.npy" "$RAW"
$PY pipeline/hr_pack.py "$RAW" "$RAW/hr/vectors.npy" "$RAW/hr/passages.jsonl"
EDITION=hr node site/rethread.mjs
