#!/bin/sh
# pipeline/refresh.sh RAW_FOLDER MODEL_FOLDER [book …]
# Imports the books (all, or only those named), then brings everything that depends on their text up to date.
# Vectors are cached in RAW_FOLDER by text, so only changed passages are computed again.
set -e
cd "$(dirname "$0")/.."
RAW=$1; MODEL=$2; shift 2
PY=${PYTHON:-python3}
$PY pipeline/import_books.py "$RAW" "$@"
$PY pipeline/make_catalog.py
node site/catalogue.mjs
node site/dump.mjs > "$RAW/passages.jsonl"
$PY pipeline/embed.py "$MODEL" "$RAW/passages.jsonl" "$RAW/vectors-cache.npz" "$RAW/vectors.npy"
$PY pipeline/pack_vectors.py "$RAW/vectors.npy" "$RAW/passages.jsonl"
$PY pipeline/pack_model.py "$MODEL" data
node site/rethread.mjs
