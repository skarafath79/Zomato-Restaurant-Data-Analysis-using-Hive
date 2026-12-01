import io
import os
from datetime import datetime, timezone
from flask import Blueprint, Response, jsonify, request
import pandas as pd

from services.data_cleaning import clean_dataframe, map_column_name
from analytics.engine import (
    apply_filters,
    compute_city_analytics,
    compute_cuisine_analytics,
    compute_dashboard_summary,
)
from hive.query_engine import HiveQueryEngine
from hadoop.hdfs_client import HadoopClient

api_bp = Blueprint("api", __name__, url_prefix="/api")

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAMPLE_CSV_PATH = os.path.join(os.path.dirname(BASE_DIR), "data", "sample_restaurants.csv")
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


class AppState:
    def __init__(self):
        self.raw_df = pd.DataFrame()
        self.cleaned_df = pd.DataFrame()
        self.cleaning_summary = None
        self.file_name = "sample_restaurants.csv"
        self.file_size_bytes = 0
        self.source = "sample"
        self.is_cleaned = True
        self.last_updated = datetime.now(timezone.utc).isoformat()
        self.upload_history: list[dict] = []
        self.hadoop = HadoopClient()
        self.hive = HiveQueryEngine()
        self.load_sample()

    def load_sample(self):
        if not os.path.exists(SAMPLE_CSV_PATH):
            raise FileNotFoundError(f"Sample dataset missing at {SAMPLE_CSV_PATH}")
        self.raw_df = pd.read_csv(SAMPLE_CSV_PATH, dtype=str, keep_default_na=False)
        self.cleaned_df, self.cleaning_summary = clean_dataframe(self.raw_df)
        self.file_name = "sample_restaurants.csv"
        self.file_size_bytes = os.path.getsize(SAMPLE_CSV_PATH)
        self.source = "sample"
        self.is_cleaned = True
        self.last_updated = datetime.now(timezone.utc).isoformat()
        self.upload_history.insert(0, {
            "id": f"ds_{int(datetime.now(timezone.utc).timestamp() * 1000)}",
            "fileName": self.file_name,
            "fileSizeBytes": self.file_size_bytes,
            "rowCount": len(self.raw_df),
            "cleanedRowCount": len(self.cleaned_df),
            "qualityScore": self.cleaning_summary["qualityScoreAfter"],
            "source": "sample",
            "uploadedAt": self.last_updated,
            "status": "Active",
        })

    def dataset_info(self) -> dict:
        cols = []
        for col in self.raw_df.columns:
            series = self.raw_df[col].fillna("").astype(str).str.strip()
            non_null = int((series != "").sum())
            sample_vals = series[series != ""]
            cols.append({
                "name": col,
                "internalName": map_column_name(col),
                "nonNullCount": non_null,
                "missingCount": int(len(self.raw_df) - non_null),
                "sampleValue": str(sample_vals.iloc[0])[:60] if len(sample_vals) else "",
            })

        return {
            "fileName": self.file_name,
            "fileSizeBytes": self.file_size_bytes,
            "source": self.source,
            "status": "Ready (Cleaned)" if self.is_cleaned else "Uploaded (Needs Cleaning)",
            "isCleaned": self.is_cleaned,
            "rawRowCount": int(len(self.raw_df)),
            "activeRowCount": int(len(self.cleaned_df)),
            "columnCount": int(len(self.raw_df.columns)),
            "columns": cols,
            "missingValuesTotal": sum(c["missingCount"] for c in cols),
            "duplicateRowsCount": self.cleaning_summary["duplicatesRemoved"] if self.cleaning_summary else 0,
            "dataQualityScore": (
                self.cleaning_summary["qualityScoreAfter"]
                if self.is_cleaned and self.cleaning_summary
                else (self.cleaning_summary["qualityScoreBefore"] if self.cleaning_summary else 85.0)
            ),
            "cleaningSummary": self.cleaning_summary,
            "uploadHistory": self.upload_history[:20],
            "lastUpdated": self.last_updated,
        }


state = AppState()


@api_bp.get("/health")
def health():
    status = state.hadoop.check_status()
    return jsonify({
        "status": "ok",
        "backend": "Python Flask + Pandas",
        "mode": status["mode"],
        "datasetFile": state.file_name,
        "activeRecords": int(len(state.cleaned_df)),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })


@api_bp.get("/dataset/info")
def dataset_info():
    return jsonify(state.dataset_info())


@api_bp.post("/dataset/load-sample")
def load_sample():
    state.load_sample()
    return jsonify({"message": "Sample dataset loaded.", "dataset": state.dataset_info()})


@api_bp.post("/dataset/upload")
def upload_dataset():
    if "file" not in request.files:
        return jsonify({"error": "No CSV file uploaded under field 'file'."}), 400
    f = request.files["file"]
    if not f.filename or not f.filename.lower().endswith(".csv"):
        return jsonify({"error": "Only .csv files are supported."}), 400
    raw_bytes = f.read()
    try:
        df = pd.read_csv(io.BytesIO(raw_bytes), dtype=str, keep_default_na=False)
    except Exception as exc:
        return jsonify({"error": f"Failed to parse CSV: {exc}"}), 400
    if df.empty:
        return jsonify({"error": "Uploaded CSV has no rows."}), 400

    state.raw_df = df
    state.cleaned_df, state.cleaning_summary = clean_dataframe(df)
    state.file_name = f.filename
    state.file_size_bytes = len(raw_bytes)
    state.source = "upload"
    state.is_cleaned = False
    state.last_updated = datetime.now(timezone.utc).isoformat()
    return jsonify({"message": f"Uploaded {f.filename}.", "dataset": state.dataset_info()})


@api_bp.post("/dataset/clean")
def clean_dataset():
    state.cleaned_df, state.cleaning_summary = clean_dataframe(state.raw_df)
    state.is_cleaned = True
    state.last_updated = datetime.now(timezone.utc).isoformat()
    return jsonify({"message": "Dataset cleaned and normalized.", "dataset": state.dataset_info()})


@api_bp.get("/dataset/preview")
def dataset_preview():
    mode = request.args.get("mode", "cleaned")
    page = max(1, int(request.args.get("page", 1)))
    limit = min(100, max(5, int(request.args.get("limit", 20))))
    offset = (page - 1) * limit
    target_df = state.raw_df if mode == "original" else state.cleaned_df
    return jsonify({
        "mode": mode,
        "columns": target_df.columns.tolist(),
        "rows": target_df.iloc[offset : offset + limit].to_dict(orient="records"),
        "total": int(len(target_df)),
        "page": page,
        "limit": limit,
    })


@api_bp.get("/dataset/download-cleaned")
def download_cleaned():
    csv_data = state.cleaned_df.to_csv(index=False)
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=zomato_cleaned.csv"},
    )


@api_bp.get("/dashboard/summary")
def dashboard_summary():
    filters = {
        "country": request.args.get("country", "All"),
        "city": request.args.get("city", "All"),
        "minRating": request.args.get("minRating"),
        "maxRating": request.args.get("maxRating"),
        "priceRange": request.args.get("priceRange"),
        "cuisine": request.args.get("cuisine", "All"),
        "onlineDelivery": request.args.get("onlineDelivery", "All"),
        "tableBooking": request.args.get("tableBooking", "All"),
    }
    return jsonify(compute_dashboard_summary(state.cleaned_df, filters))


@api_bp.get("/analytics/cities")
def analytics_cities():
    return jsonify({"cities": compute_city_analytics(state.cleaned_df)})


@api_bp.get("/analytics/cuisines")
def analytics_cuisines():
    city = request.args.get("city")
    return jsonify(compute_cuisine_analytics(state.cleaned_df, city))


@api_bp.get("/restaurants")
def list_restaurants():
    filters = {
        "country": request.args.get("country", "All"),
        "city": request.args.get("city", "All"),
        "minRating": request.args.get("minRating"),
        "priceRange": request.args.get("priceRange"),
        "cuisine": request.args.get("cuisine", "All"),
        "onlineDelivery": request.args.get("onlineDelivery", "All"),
        "tableBooking": request.args.get("tableBooking", "All"),
    }
    df = apply_filters(state.cleaned_df, filters)
    search = request.args.get("search", "").strip().lower()
    if search:
        mask = (
            df["restaurant_name"].str.lower().str.contains(search, na=False)
            | df["city"].str.lower().str.contains(search, na=False)
            | df["locality"].str.lower().str.contains(search, na=False)
            | df["cuisines"].str.lower().str.contains(search, na=False)
        )
        df = df[mask]
    rating_text = request.args.get("ratingText")
    if rating_text and rating_text != "All":
        df = df[df["rating_text"] == rating_text]

    sort_by = request.args.get("sortBy", "aggregate_rating")
    sort_dir = request.args.get("sortDir", "desc") == "asc"
    if sort_by in df.columns:
        df = df.sort_values(by=sort_by, ascending=sort_dir)

    page = max(1, int(request.args.get("page", 1)))
    limit = min(100, max(5, int(request.args.get("limit", 25))))
    total = int(len(df))
    total_pages = max(1, (total + limit - 1) // limit)
    offset = (min(page, total_pages) - 1) * limit
    return jsonify({
        "items": df.iloc[offset : offset + limit].to_dict(orient="records"),
        "total": total,
        "page": min(page, total_pages),
        "limit": limit,
        "totalPages": total_pages,
    })


@api_bp.get("/restaurants/<int:restaurant_id>")
def get_restaurant(restaurant_id: int):
    match = state.cleaned_df[state.cleaned_df["restaurant_id"] == restaurant_id]
    if match.empty:
        return jsonify({"error": f"Restaurant ID {restaurant_id} not found."}), 404
    return jsonify(match.iloc[0].to_dict())


@api_bp.get("/hive/status")
def hive_status():
    return jsonify(state.hadoop.check_status())


@api_bp.post("/hive/query")
def hive_query():
    payload = request.get_json(silent=True) or {}
    sql = str(payload.get("query", "")).strip()
    if not sql:
        return jsonify({"error": "SQL query string is required."}), 400
    status = state.hadoop.check_status()
    try:
        result = state.hive.execute(sql, state.cleaned_df, status)
        return jsonify(result)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.get("/query/history")
def query_history():
    return jsonify({"history": state.hive.get_history()})


@api_bp.post("/query/history/clear")
def clear_query_history():
    state.hive.clear_history()
    return jsonify({"message": "Query history cleared.", "history": []})


@api_bp.post("/hadoop/connect")
def hadoop_connect():
    payload = request.get_json(silent=True) or {}
    return jsonify(state.hadoop.check_status(payload))


@api_bp.post("/hadoop/upload")
def hadoop_upload():
    csv_data = state.cleaned_df.to_csv(index=False)
    return jsonify(state.hadoop.upload_csv_to_hdfs(csv_data))
