import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, AlertTriangle, Server, Database, UploadCloud } from 'lucide-react';
import { api } from '../services/api';
import type { DatasetInfo, HadoopConfig, HadoopStatus } from '../types/zomato';

interface ArchitecturePageProps {
  datasetInfo: DatasetInfo | null;
  hadoopStatus: HadoopStatus | null;
  onStatusChanged: (status: HadoopStatus) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const PIPELINE_STEPS = [
  { title: 'CSV Dataset', detail: 'Raw Zomato CSV ingestion & schema detection' },
  { title: 'Data Cleaning', detail: 'Deduplication, casting, normalization' },
  { title: 'Hadoop HDFS', detail: 'Distributed block storage (/user/zomato/data)' },
  { title: 'Hive External Table', detail: 'Schema-on-read table definition' },
  { title: 'HiveQL Queries', detail: 'MapReduce / Tez analytical aggregations' },
  { title: 'Analytics Dashboard', detail: 'Interactive charts, filters & reports' },
];

export function ArchitecturePage({
  datasetInfo,
  hadoopStatus,
  onStatusChanged,
  onNotify,
}: ArchitecturePageProps) {
  const [config, setConfig] = useState<HadoopConfig>({
    hdfsHost: 'localhost',
    hdfsPort: 9000,
    webHdfsPort: 9870,
    hiveHost: 'localhost',
    hivePort: 10000,
    hiveDatabase: 'zomato_analytics',
    hiveTable: 'zomato_restaurants',
    hdfsDirectory: '/user/zomato/data',
  });
  const [testing, setTesting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{
    uploaded: boolean;
    message: string;
    generatedCommands: string[];
  } | null>(null);

  useEffect(() => {
    if (hadoopStatus?.config) {
      setConfig(hadoopStatus.config);
    }
  }, [hadoopStatus]);

  const handleTestConnection = async (e: FormEvent) => {
    e.preventDefault();
    setTesting(true);
    try {
      const res = await api.testHadoopConnection(config);
      onStatusChanged(res);
      onNotify(res.hadoopConnected ? 'success' : 'info', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Connection test failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleHdfsUpload = async () => {
    setUploading(true);
    try {
      const res = await api.uploadToHdfs();
      setUploadResult(res);
      onNotify(res.uploaded ? 'success' : 'info', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'HDFS upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const hiveDdl = `CREATE DATABASE IF NOT EXISTS ${config.hiveDatabase};
USE ${config.hiveDatabase};

CREATE EXTERNAL TABLE IF NOT EXISTS ${config.hiveTable} (
  restaurant_id INT,
  restaurant_name STRING,
  country_code INT,
  country STRING,
  city STRING,
  address STRING,
  locality STRING,
  longitude DOUBLE,
  latitude DOUBLE,
  cuisines STRING,
  average_cost_for_two DOUBLE,
  currency STRING,
  has_table_booking STRING,
  has_online_delivery STRING,
  price_range INT,
  aggregate_rating DOUBLE,
  rating_color STRING,
  rating_text STRING,
  votes INT
)
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES (
  "separatorChar" = ",",
  "quoteChar" = "\\""
)
STORED AS TEXTFILE
LOCATION '${config.hdfsDirectory}'
TBLPROPERTIES ("skip.header.line.count"="1");`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Big Data Architecture & Hadoop/Hive Setup</h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure HDFS NameNode and HiveServer2 connections, test cluster reachability, and inspect the Big Data pipeline.
        </p>
      </div>

      {/* Honest Mode Banner */}
      <div
        className={`rounded-xl border p-4 flex items-start gap-3 text-sm ${
          hadoopStatus?.hadoopConnected
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        {hadoopStatus?.hadoopConnected ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        )}
        <div>
          <div className="font-bold">
            {hadoopStatus?.hadoopConnected ? 'Big Data Mode Active' : 'Demo Mode Active'}
          </div>
          <p className="text-xs mt-1 leading-relaxed">
            {hadoopStatus?.message ||
              'Hadoop and Hive are not connected. Demo mode is active. Analytics are currently running on the local dataset.'}
          </p>
        </div>
      </div>

      {/* Pipeline Visualization */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-base font-bold text-slate-900 mb-4">End-to-End Big Data Processing Pipeline</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {PIPELINE_STEPS.map((step, i) => (
            <div key={step.title} className="relative border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
              <div className="text-[11px] font-mono font-semibold text-[#E23744]">STEP 0{i + 1}</div>
              <div className="text-sm font-bold text-slate-900 mt-1">{step.title}</div>
              <p className="text-xs text-slate-600 mt-1 leading-snug">{step.detail}</p>
              {i < PIPELINE_STEPS.length - 1 && (
                <ArrowRight className="hidden lg:block w-4 h-4 text-slate-400 absolute -right-2.5 top-1/2 -translate-y-1/2 bg-white rounded-full" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 6 Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Hadoop Cluster Status</div>
          <div className="text-base font-bold text-slate-900 mt-1">
            {hadoopStatus?.hadoopConnected ? 'Connected' : 'Not Connected (Demo Fallback)'}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            Mode: {hadoopStatus?.mode || 'DEMO'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">HDFS NameNode Status</div>
          <div className="text-base font-bold text-slate-900 mt-1">
            {hadoopStatus?.hdfsConnected ? 'Online' : 'Offline / Unreachable'}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            hdfs://{config.hdfsHost}:{config.hdfsPort}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Apache HiveServer2 Status</div>
          <div className="text-base font-bold text-slate-900 mt-1">
            {hadoopStatus?.hiveConnected ? 'Online' : 'Offline / Using Simulator'}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono">
            jdbc:hive2://{config.hiveHost}:{config.hivePort}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Dataset Storage</div>
          <div className="text-base font-bold text-slate-900 mt-1 truncate">
            {hadoopStatus?.hdfsConnected ? hadoopStatus.hdfsPath : `Local CSV (${datasetInfo?.fileName || 'sample'})`}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {datasetInfo ? `${datasetInfo.activeRowCount.toLocaleString()} cleaned records` : '--'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Target Hive Table</div>
          <div className="text-base font-bold text-slate-900 mt-1 font-mono">
            {config.hiveDatabase}.{config.hiveTable}
          </div>
          <div className="text-xs text-slate-500 mt-1">External CSV SerDe Table</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Processing Status</div>
          <div className="text-base font-bold text-slate-900 mt-1">
            {datasetInfo?.isCleaned ? 'Normalized & Ready' : 'Pending Cleaning'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Quality Score: {datasetInfo?.dataQualityScore ?? '--'}%
          </div>
        </div>
      </div>

      {/* Configurable Connection Setup + HDFS Upload */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleTestConnection} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[#E23744]" />
            <h2 className="text-base font-bold text-slate-900">Configurable Cluster Connection</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-600 mb-1">HDFS NameNode Host</label>
              <input
                type="text"
                value={config.hdfsHost}
                onChange={(e) => setConfig({ ...config, hdfsHost: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">HDFS RPC / WebHDFS Ports</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={config.hdfsPort}
                  onChange={(e) => setConfig({ ...config, hdfsPort: Number(e.target.value) })}
                  className="w-1/2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
                  aria-label="HDFS Port"
                />
                <input
                  type="number"
                  value={config.webHdfsPort}
                  onChange={(e) => setConfig({ ...config, webHdfsPort: Number(e.target.value) })}
                  className="w-1/2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
                  aria-label="WebHDFS Port"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1">HiveServer2 Host</label>
              <input
                type="text"
                value={config.hiveHost}
                onChange={(e) => setConfig({ ...config, hiveHost: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">HiveServer2 Port</label>
              <input
                type="number"
                value={config.hivePort}
                onChange={(e) => setConfig({ ...config, hivePort: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1">Hive Database</label>
              <input
                type="text"
                value={config.hiveDatabase}
                onChange={(e) => setConfig({ ...config, hiveDatabase: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Hive Table</label>
              <input
                type="text"
                value={config.hiveTable}
                onChange={(e) => setConfig({ ...config, hiveTable: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-600 mb-1">HDFS Target Directory</label>
              <input
                type="text"
                value={config.hdfsDirectory}
                onChange={(e) => setConfig({ ...config, hdfsDirectory: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={testing}
              className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {testing ? 'Testing Connection...' : 'Test Hadoop & Hive Connection'}
            </button>
            <button
              type="button"
              onClick={handleHdfsUpload}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#E23744] text-white rounded-lg hover:bg-[#c82834] disabled:opacity-50"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>{uploading ? 'Syncing...' : 'Upload Cleaned CSV to HDFS'}</span>
            </button>
          </div>

          {uploadResult && (
            <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2">
              <p className="font-medium text-slate-800">{uploadResult.message}</p>
              <div className="font-mono text-[11px] bg-slate-900 text-emerald-300 p-3 rounded overflow-x-auto space-y-1">
                {uploadResult.generatedCommands.map((cmd, idx) => (
                  <div key={idx}>$ {cmd}</div>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Hive External Table DDL */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#E23744]" />
            <h2 className="text-base font-bold text-slate-900">Hive External Table DDL (hive_schema.sql)</h2>
          </div>
          <p className="text-xs text-slate-500">
            Schema-on-read DDL mapping the HDFS CSV directory directly to{' '}
            <span className="font-mono">{config.hiveDatabase}.{config.hiveTable}</span>.
          </p>
          <pre className="p-4 bg-[#0F172A] text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed">
            {hiveDdl}
          </pre>
        </div>
      </div>
    </div>
  );
}
