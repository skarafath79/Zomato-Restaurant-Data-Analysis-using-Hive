import { useEffect, useState } from 'react';
import { Play, Copy, Trash2, Download, History, Eraser } from 'lucide-react';
import { api, downloadCsvFromObjects } from '../services/api';
import type { HadoopStatus, HiveQueryResult, QueryHistoryItem } from '../types/zomato';

interface HiveQueryPageProps {
  hadoopStatus: HadoopStatus | null;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const PREDEFINED_QUERIES: { id: string; title: string; sql: string }[] = [
  {
    id: 'q1',
    title: '01. Total Restaurants',
    sql: `SELECT COUNT(*) AS total_restaurants\nFROM zomato_restaurants;`,
  },
  {
    id: 'q2',
    title: '02. Restaurants by City',
    sql: `SELECT city, COUNT(*) AS restaurant_count\nFROM zomato_restaurants\nGROUP BY city\nORDER BY restaurant_count DESC\nLIMIT 20;`,
  },
  {
    id: 'q3',
    title: '03. Top Rated Restaurants',
    sql: `SELECT restaurant_name, city, aggregate_rating, votes\nFROM zomato_restaurants\nWHERE aggregate_rating > 0\nORDER BY aggregate_rating DESC, votes DESC\nLIMIT 20;`,
  },
  {
    id: 'q4',
    title: '04. Average Cost by City',
    sql: `SELECT city, ROUND(AVG(average_cost_for_two), 2) AS avg_cost, COUNT(*) AS venues\nFROM zomato_restaurants\nGROUP BY city\nORDER BY avg_cost DESC;`,
  },
  {
    id: 'q5',
    title: '05. Online Delivery Availability',
    sql: `SELECT has_online_delivery, COUNT(*) AS total\nFROM zomato_restaurants\nGROUP BY has_online_delivery;`,
  },
  {
    id: 'q6',
    title: '06. Table Booking Availability',
    sql: `SELECT has_table_booking, COUNT(*) AS total\nFROM zomato_restaurants\nGROUP BY has_table_booking;`,
  },
  {
    id: 'q7',
    title: '07. Rating Distribution',
    sql: `SELECT rating_text, COUNT(*) AS restaurant_count\nFROM zomato_restaurants\nGROUP BY rating_text\nORDER BY restaurant_count DESC;`,
  },
  {
    id: 'q8',
    title: '08. Price Range Distribution',
    sql: `SELECT price_range, COUNT(*) AS restaurant_count\nFROM zomato_restaurants\nGROUP BY price_range\nORDER BY price_range;`,
  },
  {
    id: 'q9',
    title: '09. Most Popular Cuisines (Exploded)',
    sql: `SELECT cuisine, COUNT(*) AS restaurant_count, ROUND(AVG(aggregate_rating), 2) AS avg_rating\nFROM zomato_restaurants\nLATERAL VIEW explode(split(cuisines, ',')) t AS cuisine\nWHERE aggregate_rating > 0\nGROUP BY cuisine\nORDER BY restaurant_count DESC\nLIMIT 20;`,
  },
  {
    id: 'q10',
    title: '10. City-Wise Average Rating',
    sql: `SELECT city, ROUND(AVG(aggregate_rating), 2) AS average_rating, COUNT(*) AS rated_venues\nFROM zomato_restaurants\nWHERE aggregate_rating > 0\nGROUP BY city\nORDER BY average_rating DESC;`,
  },
];

export function HiveQueryPage({ hadoopStatus, onNotify }: HiveQueryPageProps) {
  const [selectedPreset, setSelectedPreset] = useState('q2');
  const [sql, setSql] = useState(PREDEFINED_QUERIES[1].sql);
  const [result, setResult] = useState<HiveQueryResult | null>(null);
  const [history, setHistory] = useState<QueryHistoryItem[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = () => {
    api
      .getQueryHistory()
      .then((res) => setHistory(res.history))
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
    runQuery(PREDEFINED_QUERIES[1].sql, true);
  }, []);

  const runQuery = async (queryText = sql, silent = false) => {
    setRunning(true);
    setError(null);
    try {
      const res = await api.executeHiveQuery(queryText);
      setResult(res);
      loadHistory();
      if (!silent) {
        onNotify('success', `Returned ${res.rowCount} row(s) in ${res.executionTimeMs} ms.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Query execution failed.';
      setError(msg);
      loadHistory();
      if (!silent) onNotify('error', msg);
    } finally {
      setRunning(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      onNotify('info', 'HiveQL query copied to clipboard.');
    } catch {
      onNotify('error', 'Unable to copy to clipboard.');
    }
  };

  const handleExport = () => {
    if (!result || result.rows.length === 0) return;
    downloadCsvFromObjects('hive_query_results.csv', result.columns, result.rows);
    onNotify('success', `Exported ${result.rows.length} row(s) to CSV.`);
  };

  const handleClearHistory = async () => {
    try {
      await api.clearQueryHistory();
      setHistory([]);
      onNotify('info', 'Query history cleared.');
    } catch {
      onNotify('error', 'Failed to clear query history.');
    }
  };

  const isBigData = hadoopStatus?.mode === 'BIG_DATA';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Hive Query Explorer</h1>
          <p className="text-sm text-slate-600 mt-1">
            Execute HiveQL analytical queries against <span className="font-mono">zomato_restaurants</span> and{' '}
            <span className="font-mono">zomato_cuisines</span>.
          </p>
        </div>

        {/* Transparent Execution Mode Label */}
        <div
          className={`px-3.5 py-2 rounded-lg border text-xs font-bold tracking-wide whitespace-nowrap shrink-0 ${
            isBigData
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {isBigData ? 'ACTUAL HIVE QUERY – BIG DATA MODE' : 'SIMULATED QUERY – DEMO MODE'}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Predefined Queries Sidebar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 h-fit">
          <h2 className="text-sm font-bold text-slate-900">Predefined HiveQL Queries</h2>
          <p className="text-xs text-slate-500 pb-2 border-b border-slate-100">
            Select a query to load and run
          </p>
          <div className="space-y-1">
            {PREDEFINED_QUERIES.map((q) => {
              const active = selectedPreset === q.id;
              return (
                <button
                  key={q.id}
                  onClick={() => {
                    setSelectedPreset(q.id);
                    setSql(q.sql);
                    runQuery(q.sql);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#E23744] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {q.title}
                </button>
              );
            })}
          </div>
          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
            <div className="font-semibold text-slate-700">Available Tables</div>
            <div className="font-mono">zomato_restaurants</div>
            <div className="font-mono">zomato_cuisines</div>
          </div>
        </div>

        {/* SQL Editor + Results */}
        <div className="xl:col-span-3 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono text-slate-300">
                hive&gt; database: {hadoopStatus?.config.hiveDatabase || 'zomato_analytics'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy SQL</span>
                </button>
                <button
                  onClick={() => {
                    setSql('');
                    setSelectedPreset('');
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
                <button
                  onClick={() => runQuery(sql)}
                  disabled={running}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#E23744] hover:bg-[#c82834] text-white rounded-md disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{running ? 'Executing...' : 'Execute Query'}</span>
                </button>
              </div>
            </div>

            <textarea
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              rows={7}
              spellCheck={false}
              placeholder="Write your HiveQL SELECT query here..."
              className="w-full p-4 font-mono text-xs sm:text-sm bg-[#0F172A] text-emerald-300 focus:outline-none resize-y"
              aria-label="HiveQL SQL Editor"
            />

            {error && (
              <div className="px-4 py-3 bg-red-50 border-t border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}
          </div>

          {/* Results Table */}
          {result && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-bold text-slate-900">Query Results</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {result.rowCount.toLocaleString()} record(s)
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {result.executionTimeMs} ms
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="font-semibold text-amber-800">{result.modeLabel}</span>
                </div>
                <button
                  onClick={handleExport}
                  disabled={result.rows.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Results CSV</span>
                </button>
              </div>

              <div className="overflow-x-auto max-h-[380px]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                    <tr>
                      {result.columns.map((col) => (
                        <th key={col} className="py-2.5 px-4 font-mono font-semibold whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.rows.length === 0 ? (
                      <tr>
                        <td colSpan={Math.max(1, result.columns.length)} className="py-8 text-center text-slate-500">
                          Query returned 0 rows.
                        </td>
                      </tr>
                    ) : (
                      result.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          {result.columns.map((col) => (
                            <td
                              key={col}
                              className="py-2 px-4 font-mono text-slate-800 tabular-nums whitespace-nowrap"
                            >
                              {row[col] !== null && row[col] !== undefined ? String(row[col]) : 'NULL'}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Query History */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-slate-500" />
                <h2 className="text-sm font-bold text-slate-900">Query Execution History</h2>
              </div>
              {history.length > 0 && (
                <button
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear History</span>
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No executed queries recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto">
                {history.slice(0, 12).map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-xs text-slate-900 truncate">{item.query}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {item.status} · {item.rowCount} rows · {item.executionTimeMs} ms ·{' '}
                        {item.mode === 'BIG_DATA' ? 'Actual Hive' : 'Demo Simulator'} ·{' '}
                        {new Date(item.executedAt).toLocaleTimeString()}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setSql(item.query);
                        runQuery(item.query);
                      }}
                      className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      Re-run
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
