import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Upload, Sparkles, Download, RotateCcw, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { api, triggerFileDownload } from '../services/api';
import { KpiCard } from '../components/KpiCard';
import type { DatasetInfo } from '../types/zomato';

interface DatasetPageProps {
  refreshTick: number;
  onDatasetChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function DatasetPage({ refreshTick, onDatasetChanged, onNotify }: DatasetPageProps) {
  const [info, setInfo] = useState<DatasetInfo | null>(null);
  const [previewMode, setPreviewMode] = useState<'original' | 'cleaned'>('cleaned');
  const [previewData, setPreviewData] = useState<{
    columns: string[];
    rows: Record<string, unknown>[];
    total: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchInfoAndPreview = async (mode = previewMode) => {
    try {
      const [dsInfo, preview] = await Promise.all([
        api.getDatasetInfo(),
        api.getDatasetPreview(mode, 1, 15),
      ]);
      setInfo(dsInfo);
      setPreviewData(preview);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load dataset profile.');
    }
  };

  useEffect(() => {
    fetchInfoAndPreview(previewMode);
  }, [refreshTick, previewMode]);

  const handleFileUpload = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      onNotify('error', 'Only CSV (.csv) datasets are supported.');
      return;
    }
    setBusy(true);
    setUploadProgress(0);
    try {
      const res = await api.uploadDataset(file, (pct) => setUploadProgress(pct));
      setInfo(res.dataset);
      setPreviewMode('original');
      onDatasetChanged();
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'CSV upload failed.');
    } finally {
      setBusy(false);
      setTimeout(() => setUploadProgress(null), 800);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleLoadSample = async () => {
    setBusy(true);
    try {
      const res = await api.loadSampleDataset();
      setInfo(res.dataset);
      setPreviewMode('cleaned');
      onDatasetChanged();
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load sample dataset.');
    } finally {
      setBusy(false);
    }
  };

  const handleCleanDataset = async () => {
    setBusy(true);
    try {
      const res = await api.cleanDataset();
      setInfo(res.dataset);
      setPreviewMode('cleaned');
      onDatasetChanged();
      onNotify('success', 'Dataset cleaned, normalized, and activated for all analytics.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Data cleaning failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!info) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dataset Management & Data Cleaning</h1>
          <p className="text-sm text-slate-600 mt-1">
            Upload Zomato CSV datasets, inspect auto-detected schema mapping, run data preprocessing, and export cleaned CSVs.
          </p>
        </div>

        <button
          onClick={handleLoadSample}
          disabled={busy}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-800 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Load Sample Dataset</span>
        </button>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`bg-white border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
          isDragging ? 'border-[#E23744] bg-red-50/40' : 'border-slate-300'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFileUpload(f);
          }}
        />
        <Upload className="w-8 h-8 text-[#E23744] mx-auto" />
        <h2 className="text-base font-bold text-slate-900 mt-3">Upload Zomato CSV Dataset</h2>
        <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
          Drag and drop your CSV file here, or browse from disk. Column headers like{' '}
          <span className="font-mono">Restaurant Name</span>,{' '}
          <span className="font-mono">Average Cost for two</span>, and{' '}
          <span className="font-mono">Aggregate rating</span> are automatically normalized.
        </p>
        <div className="mt-4">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold bg-[#E23744] text-white rounded-lg hover:bg-[#c82834] disabled:opacity-50"
          >
            Browse CSV File
          </button>
        </div>

        {uploadProgress !== null && (
          <div className="max-w-sm mx-auto mt-4">
            <div className="flex justify-between text-xs text-slate-600 mb-1 tabular-nums">
              <span>Uploading CSV...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#E23744] transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Dataset Profile KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Active Dataset"
          value={info.fileName}
          detail={`${(info.fileSizeBytes / 1024).toFixed(1)} KB · ${info.status}`}
        />
        <KpiCard
          label="Row Count (Raw / Clean)"
          value={`${info.rawRowCount.toLocaleString()} / ${info.activeRowCount.toLocaleString()}`}
          detail={`${info.columnCount} columns detected`}
          accent
        />
        <KpiCard
          label="Missing Values"
          value={info.missingValuesTotal.toLocaleString()}
          detail="Raw empty cells detected"
        />
        <KpiCard
          label="Duplicate Rows"
          value={info.duplicateRowsCount.toLocaleString()}
          detail="Identified for deduplication"
        />
        <KpiCard
          label="Data Quality Score"
          value={`${info.dataQualityScore}%`}
          detail={info.isCleaned ? 'Cleaned & normalized' : 'Pre-cleaning score'}
        />
      </div>

      {/* Data Cleaning Controls & Before/After Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Data Cleaning & Preprocessing Pipeline</h2>
            <p className="text-xs text-slate-500">
              Deduplicate records, trim whitespace, standardize city/cuisine casing, cast numerics, and classify unrated records.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPreviewMode('original')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                previewMode === 'original'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Preview Original Data
            </button>
            <button
              onClick={handleCleanDataset}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#E23744] text-white rounded-lg hover:bg-[#c82834] disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Clean & Process Dataset</span>
            </button>
            <button
              onClick={() => setPreviewMode('cleaned')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                previewMode === 'cleaned'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Preview Cleaned Data
            </button>
            <button
              onClick={() =>
                triggerFileDownload(api.downloadUrl('/api/dataset/download-cleaned'), 'zomato_cleaned.csv')
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-200 bg-white text-slate-800 rounded-lg hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Cleaned CSV</span>
            </button>
          </div>
        </div>

        {info.cleaningSummary && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700">Before vs After Processing Metrics</h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="border border-slate-200 rounded-lg p-3">
                  <div className="text-slate-500">Raw Records</div>
                  <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
                    {info.cleaningSummary.rawRowCount.toLocaleString()}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3">
                  <div className="text-slate-500">Cleaned Records</div>
                  <div className="text-lg font-bold font-mono text-emerald-700 tabular-nums mt-0.5">
                    {info.cleaningSummary.cleanedRowCount.toLocaleString()}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3">
                  <div className="text-slate-500">Duplicates Removed</div>
                  <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
                    {info.cleaningSummary.duplicatesRemoved}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3">
                  <div className="text-slate-500">Quality Score Lift</div>
                  <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
                    {info.cleaningSummary.qualityScoreBefore}% → {info.cleaningSummary.qualityScoreAfter}%
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">Cleaning Actions Performed</h3>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {info.cleaningSummary.actions.map((act, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Data Preview Table */}
      {previewData && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-slate-500" />
              <h2 className="text-sm font-bold text-slate-900">
                {previewMode === 'original' ? 'Original Raw CSV Preview' : 'Cleaned & Normalized Dataset Preview'}
              </h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              Showing first {previewData.rows.length} of {previewData.total.toLocaleString()} rows
            </span>
          </div>
          <div className="overflow-x-auto max-h-[340px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                <tr>
                  {previewData.columns.map((c) => (
                    <th key={c} className="py-2 px-3 font-mono font-semibold whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {previewData.columns.map((c) => (
                      <td key={c} className="py-2 px-3 text-slate-700 max-w-[180px] truncate whitespace-nowrap">
                        {String(row[c] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Column Mapping & Upload History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Detected Schema & Column Normalization</h2>
          </div>
          <div className="overflow-x-auto max-h-[300px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-4 font-semibold">CSV Column</th>
                  <th className="py-2 px-4 font-semibold">Internal Hive Column</th>
                  <th className="py-2 px-4 font-semibold text-right">Missing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {info.columns.map((c) => (
                  <tr key={c.name}>
                    <td className="py-2 px-4 font-medium text-slate-900">{c.name}</td>
                    <td className="py-2 px-4 font-mono text-emerald-700">{c.internalName}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums">{c.missingCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Upload History</h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
            {info.uploadHistory.map((item) => (
              <div key={item.id} className="px-5 py-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{item.fileName}</div>
                  <div className="text-slate-500 mt-0.5 tabular-nums">
                    {item.cleanedRowCount.toLocaleString()} clean rows · Quality {item.qualityScore}% ·{' '}
                    {new Date(item.uploadedAt).toLocaleString()}
                  </div>
                </div>
                <span
                  className={`font-semibold ${
                    item.status === 'Active' ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
