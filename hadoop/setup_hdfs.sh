#!/usr/bin/env bash
set -euo pipefail

HDFS_DIR="${HDFS_DIRECTORY:-/user/zomato/data}"
LOCAL_CSV="${1:-data/sample_restaurants.csv}"

echo "Creating HDFS directory: ${HDFS_DIR}"
hdfs dfs -mkdir -p "${HDFS_DIR}"

echo "Uploading ${LOCAL_CSV} to HDFS..."
hdfs dfs -put -f "${LOCAL_CSV}" "${HDFS_DIR}/zomato_cleaned.csv"

echo "Verifying HDFS contents:"
hdfs dfs -ls "${HDFS_DIR}"
