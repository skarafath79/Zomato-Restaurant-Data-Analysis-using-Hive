import net from 'net';
import type { HadoopConfig, HadoopStatus } from '../src/types/zomato';

function probeTcp(host: string, port: number, timeoutMs = 1200): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok: boolean) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(ok);
      }
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    try {
      socket.connect(port, host);
    } catch {
      finish(false);
    }
  });
}

class HadoopService {
  private config: HadoopConfig = {
    hdfsHost: process.env.HDFS_HOST || 'localhost',
    hdfsPort: Number(process.env.HDFS_PORT || 9000),
    webHdfsPort: Number(process.env.WEBHDFS_PORT || 9870),
    hiveHost: process.env.HIVE_HOST || 'localhost',
    hivePort: Number(process.env.HIVE_PORT || 10000),
    hiveDatabase: process.env.HIVE_DATABASE || 'zomato_analytics',
    hiveTable: process.env.HIVE_TABLE || 'zomato_restaurants',
    hdfsDirectory: process.env.HDFS_DIRECTORY || '/user/zomato/data',
  };

  private lastStatus: HadoopStatus | null = null;
  private lastUploadAt: string | null = null;

  public getConfig(): HadoopConfig {
    return { ...this.config };
  }

  public async checkStatus(customConfig?: Partial<HadoopConfig>): Promise<HadoopStatus> {
    if (customConfig) {
      this.config = {
        ...this.config,
        ...customConfig,
        hdfsPort: Number(customConfig.hdfsPort ?? this.config.hdfsPort),
        webHdfsPort: Number(customConfig.webHdfsPort ?? this.config.webHdfsPort),
        hivePort: Number(customConfig.hivePort ?? this.config.hivePort),
      };
    }

    const [hdfsUp, webHdfsUp, hiveUp] = await Promise.all([
      probeTcp(this.config.hdfsHost, this.config.hdfsPort),
      probeTcp(this.config.hdfsHost, this.config.webHdfsPort),
      probeTcp(this.config.hiveHost, this.config.hivePort),
    ]);

    const hdfsConnected = hdfsUp || webHdfsUp;
    const hiveConnected = hiveUp;
    const hadoopConnected = hdfsConnected && hiveConnected;
    const mode: 'DEMO' | 'BIG_DATA' = hadoopConnected ? 'BIG_DATA' : 'DEMO';

    const message = hadoopConnected
      ? `Connected to HDFS (${this.config.hdfsHost}:${this.config.hdfsPort}) and HiveServer2 (${this.config.hiveHost}:${this.config.hivePort}). Big Data Mode is active.`
      : 'Hadoop and Hive are not connected. Demo mode is active. Analytics are currently running on the local dataset.';

    this.lastStatus = {
      mode,
      hadoopConnected,
      hdfsConnected,
      hiveConnected,
      message,
      config: { ...this.config },
      lastChecked: new Date().toISOString(),
      hdfsPath: `hdfs://${this.config.hdfsHost}:${this.config.hdfsPort}${this.config.hdfsDirectory}/zomato_cleaned.csv`,
      hiveTableFull: `${this.config.hiveDatabase}.${this.config.hiveTable}`,
      lastUploadAt: this.lastUploadAt,
    };

    return this.lastStatus;
  }

  public async uploadToHdfs(csvContent: string): Promise<{
    uploaded: boolean;
    mode: 'DEMO' | 'BIG_DATA';
    hdfsTarget: string;
    message: string;
    generatedCommands: string[];
  }> {
    const status = await this.checkStatus();
    const targetPath = `${this.config.hdfsDirectory}/zomato_cleaned.csv`;
    const hdfsTarget = `hdfs://${this.config.hdfsHost}:${this.config.hdfsPort}${targetPath}`;

    const generatedCommands = [
      `hdfs dfs -mkdir -p ${this.config.hdfsDirectory}`,
      `hdfs dfs -put -f zomato_cleaned.csv ${targetPath}`,
      `beeline -u "jdbc:hive2://${this.config.hiveHost}:${this.config.hivePort}/default" -e "CREATE DATABASE IF NOT EXISTS ${this.config.hiveDatabase};"`,
      `beeline -u "jdbc:hive2://${this.config.hiveHost}:${this.config.hivePort}/${this.config.hiveDatabase}" -f hadoop/hive_schema.sql`,
    ];

    if (!status.hdfsConnected) {
      return {
        uploaded: false,
        mode: 'DEMO',
        hdfsTarget,
        message:
          'HDFS NameNode is not reachable in this environment. Running in Demo Mode; use the generated HDFS & Hive commands below when deploying on a Hadoop cluster.',
        generatedCommands,
      };
    }

    // Attempt real WebHDFS PUT if WebHDFS port responds
    try {
      const url = `http://${this.config.hdfsHost}:${this.config.webHdfsPort}/webhdfs/v1${targetPath}?op=CREATE&overwrite=true`;
      const initRes = await fetch(url, { method: 'PUT', redirect: 'manual' });
      const location = initRes.headers.get('location');
      if (location) {
        const putRes = await fetch(location, {
          method: 'PUT',
          headers: { 'Content-Type': 'text/csv' },
          body: csvContent,
        });
        if (putRes.ok) {
          this.lastUploadAt = new Date().toISOString();
          return {
            uploaded: true,
            mode: status.mode,
            hdfsTarget,
            message: `Dataset uploaded successfully to ${hdfsTarget} via WebHDFS.`,
            generatedCommands,
          };
        }
      }
      throw new Error(`WebHDFS returned HTTP ${initRes.status}`);
    } catch (err) {
      return {
        uploaded: false,
        mode: status.mode,
        hdfsTarget,
        message: `HDFS upload failed: ${err instanceof Error ? err.message : 'Unknown error'}. Demo Mode remains active.`,
        generatedCommands,
      };
    }
  }
}

export const hadoopService = new HadoopService();
