import os
import socket
from datetime import datetime, timezone
import requests


def probe_tcp(host: str, port: int, timeout: float = 1.2) -> bool:
    try:
        with socket.create_connection((host, int(port)), timeout=timeout):
            return True
    except OSError:
        return False


class HadoopClient:
    def __init__(self):
        self.config = {
            "hdfsHost": os.getenv("HDFS_HOST", "localhost"),
            "hdfsPort": int(os.getenv("HDFS_PORT", "9000")),
            "webHdfsPort": int(os.getenv("WEBHDFS_PORT", "9870")),
            "hiveHost": os.getenv("HIVE_HOST", "localhost"),
            "hivePort": int(os.getenv("HIVE_PORT", "10000")),
            "hiveDatabase": os.getenv("HIVE_DATABASE", "zomato_analytics"),
            "hiveTable": os.getenv("HIVE_TABLE", "zomato_restaurants"),
            "hdfsDirectory": os.getenv("HDFS_DIRECTORY", "/user/zomato/data"),
        }
        self.last_upload_at = None

    def check_status(self, overrides: dict | None = None) -> dict:
        if overrides:
            for k in ("hdfsHost", "hiveHost", "hiveDatabase", "hiveTable", "hdfsDirectory"):
                if k in overrides and overrides[k]:
                    self.config[k] = str(overrides[k])
            for k in ("hdfsPort", "webHdfsPort", "hivePort"):
                if k in overrides and overrides[k]:
                    self.config[k] = int(overrides[k])

        hdfs_up = probe_tcp(self.config["hdfsHost"], self.config["hdfsPort"]) or probe_tcp(
            self.config["hdfsHost"], self.config["webHdfsPort"]
        )
        hive_up = probe_tcp(self.config["hiveHost"], self.config["hivePort"])
        hadoop_up = hdfs_up and hive_up
        mode = "BIG_DATA" if hadoop_up else "DEMO"

        message = (
            f"Connected to HDFS ({self.config['hdfsHost']}:{self.config['hdfsPort']}) and HiveServer2 "
            f"({self.config['hiveHost']}:{self.config['hivePort']}). Big Data Mode is active."
            if hadoop_up
            else "Hadoop and Hive are not connected. Demo mode is active. Analytics are currently running on the local dataset."
        )

        return {
            "mode": mode,
            "hadoopConnected": hadoop_up,
            "hdfsConnected": hdfs_up,
            "hiveConnected": hive_up,
            "message": message,
            "config": dict(self.config),
            "lastChecked": datetime.now(timezone.utc).isoformat(),
            "hdfsPath": f"hdfs://{self.config['hdfsHost']}:{self.config['hdfsPort']}{self.config['hdfsDirectory']}/zomato_cleaned.csv",
            "hiveTableFull": f"{self.config['hiveDatabase']}.{self.config['hiveTable']}",
            "lastUploadAt": self.last_upload_at,
        }

    def upload_csv_to_hdfs(self, csv_content: str) -> dict:
        status = self.check_status()
        target_path = f"{self.config['hdfsDirectory']}/zomato_cleaned.csv"
        hdfs_target = f"hdfs://{self.config['hdfsHost']}:{self.config['hdfsPort']}{target_path}"
        commands = [
            f"hdfs dfs -mkdir -p {self.config['hdfsDirectory']}",
            f"hdfs dfs -put -f zomato_cleaned.csv {target_path}",
            f"beeline -u \"jdbc:hive2://{self.config['hiveHost']}:{self.config['hivePort']}/default\" -e \"CREATE DATABASE IF NOT EXISTS {self.config['hiveDatabase']};\"",
            f"beeline -u \"jdbc:hive2://{self.config['hiveHost']}:{self.config['hivePort']}/{self.config['hiveDatabase']}\" -f hadoop/hive_schema.sql",
        ]

        if not status["hdfsConnected"]:
            return {
                "uploaded": False,
                "mode": "DEMO",
                "hdfsTarget": hdfs_target,
                "message": "HDFS NameNode is not reachable. Running in Demo Mode; execute the generated commands on your Hadoop cluster.",
                "generatedCommands": commands,
            }

        try:
            init_url = (
                f"http://{self.config['hdfsHost']}:{self.config['webHdfsPort']}"
                f"/webhdfs/v1{target_path}?op=CREATE&overwrite=true"
            )
            init_resp = requests.put(init_url, allow_redirects=False, timeout=5)
            location = init_resp.headers.get("Location")
            if not location:
                raise RuntimeError(f"WebHDFS did not return redirect location (HTTP {init_resp.status_code})")
            put_resp = requests.put(location, data=csv_content.encode("utf-8"), timeout=15)
            put_resp.raise_for_status()
            self.last_upload_at = datetime.now(timezone.utc).isoformat()
            return {
                "uploaded": True,
                "mode": status["mode"],
                "hdfsTarget": hdfs_target,
                "message": f"Uploaded cleaned dataset successfully to {hdfs_target}",
                "generatedCommands": commands,
            }
        except Exception as exc:
            return {
                "uploaded": False,
                "mode": status["mode"],
                "hdfsTarget": hdfs_target,
                "message": f"WebHDFS upload failed: {exc}",
                "generatedCommands": commands,
            }
