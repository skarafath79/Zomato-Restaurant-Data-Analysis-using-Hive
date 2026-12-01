import re
import sqlite3
import time
from datetime import datetime, timezone
import pandas as pd
from analytics.engine import explode_cuisines


class HiveQueryEngine:
    def __init__(self):
        self.history: list[dict] = []

    def execute(self, sql: str, df: pd.DataFrame, hadoop_status: dict) -> dict:
        started = time.perf_counter()
        cleaned_sql = "\n".join(
            line for line in sql.splitlines() if not line.strip().startswith("--")
        ).strip().rstrip(";")

        if not cleaned_sql:
            raise ValueError("Query cannot be empty.")

        # Big Data Mode via PyHive when HiveServer2 is actually reachable
        if hadoop_status.get("hiveConnected"):
            try:
                from pyhive import hive  # type: ignore

                cfg = hadoop_status["config"]
                conn = hive.Connection(
                    host=cfg["hiveHost"],
                    port=int(cfg["hivePort"]),
                    database=cfg["hiveDatabase"],
                )
                cursor = conn.cursor()
                cursor.execute(cleaned_sql)
                cols = [desc[0] for desc in (cursor.description or [])]
                raw_rows = cursor.fetchall()
                rows = [dict(zip(cols, r)) for r in raw_rows]
                elapsed = round((time.perf_counter() - started) * 1000, 2)
                self._add_history(sql, len(rows), elapsed, "BIG_DATA", "Success")
                return {
                    "query": sql.strip(),
                    "columns": cols,
                    "rows": rows,
                    "rowCount": len(rows),
                    "executionTimeMs": elapsed,
                    "mode": "BIG_DATA",
                    "modeLabel": "ACTUAL HIVE QUERY – BIG DATA MODE",
                    "executedAt": datetime.now(timezone.utc).isoformat(),
                }
            except ImportError:
                pass

        # Demo Mode Simulation Engine powered by SQLite + Pandas exploded cuisine view
        try:
            if re.match(r"^SHOW\s+TABLES$", cleaned_sql, re.I):
                rows = [
                    {"tab_name": "zomato_restaurants", "description": "Main cleaned Zomato restaurant dataset"},
                    {"tab_name": "zomato_cuisines", "description": "Exploded cuisine-level analytics view"},
                ]
                elapsed = round((time.perf_counter() - started) * 1000, 2)
                self._add_history(sql, len(rows), elapsed, "DEMO", "Success")
                return self._demo_result(sql, ["tab_name", "description"], rows, elapsed)

            conn = sqlite3.connect(":memory:")
            df.to_sql("zomato_restaurants", conn, index=False, if_exists="replace")
            exploded = explode_cuisines(df)
            exploded.to_sql("zomato_cuisines", conn, index=False, if_exists="replace")

            # Rewrite Hive LATERAL VIEW explode(split(cuisines, ',')) syntax cleanly to zomato_cuisines
            sim_sql = re.sub(
                r"FROM\s+zomato_restaurants\s+LATERAL\s+VIEW\s+explode\s*\(\s*split\s*\(\s*cuisines\s*,\s*['\"],['\"]\s*\)\s*\)\s+[a-zA-Z0-9_]+\s+AS\s+([a-zA-Z0-9_]+)",
                "FROM zomato_cuisines",
                cleaned_sql,
                flags=re.I,
            )

            cursor = conn.execute(sim_sql)
            cols = [desc[0] for desc in (cursor.description or [])]
            rows = [dict(zip(cols, r)) for r in cursor.fetchall()]
            conn.close()

            elapsed = round((time.perf_counter() - started) * 1000, 2)
            self._add_history(sql, len(rows), elapsed, "DEMO", "Success")
            return self._demo_result(sql, cols, rows, elapsed)
        except Exception as exc:
            elapsed = round((time.perf_counter() - started) * 1000, 2)
            self._add_history(sql, 0, elapsed, "DEMO", "Error", str(exc))
            raise ValueError(str(exc))

    def _demo_result(self, sql: str, cols: list[str], rows: list[dict], elapsed: float) -> dict:
        return {
            "query": sql.strip(),
            "columns": cols,
            "rows": rows,
            "rowCount": len(rows),
            "executionTimeMs": elapsed,
            "mode": "DEMO",
            "modeLabel": "SIMULATED QUERY – DEMO MODE",
            "executedAt": datetime.now(timezone.utc).isoformat(),
            "engineNotes": "Executed on normalized dataset via Python HiveQL Simulator (Demo Mode).",
        }

    def _add_history(self, sql: str, row_count: int, elapsed: float, mode: str, status: str, error: str | None = None):
        self.history.insert(0, {
            "id": f"q_{int(time.time() * 1000)}",
            "query": sql.strip(),
            "rowCount": row_count,
            "executionTimeMs": elapsed,
            "mode": mode,
            "status": status,
            "errorMessage": error,
            "executedAt": datetime.now(timezone.utc).isoformat(),
        })
        self.history = self.history[:50]

    def get_history(self) -> list[dict]:
        return self.history

    def clear_history(self):
        self.history = []
