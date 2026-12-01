import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Plus, X } from 'lucide-react';
import { api } from '../services/api';
import { KpiCard } from '../components/KpiCard';
import type { CuisineMetric } from '../types/zomato';

interface CuisineAnalyticsPageProps {
  refreshTick: number;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const PIE_COLORS = ['#E23744', '#0F172A', '#2563EB', '#059669', '#D97706', '#64748B', '#0EA5E9', '#9333EA'];

export function CuisineAnalyticsPage({ refreshTick, onNotify }: CuisineAnalyticsPageProps) {
  const [cityFilter, setCityFilter] = useState('All');
  const [availableCities, setAvailableCities] = useState<string[]>([]);
  const [totalUnique, setTotalUnique] = useState(0);
  const [cuisines, setCuisines] = useState<CuisineMetric[]>([]);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getDashboardSummary({})
      .then((res) => setAvailableCities(res.filterOptions.cities))
      .catch(() => {});
  }, [refreshTick]);

  useEffect(() => {
    setLoading(true);
    api
      .getCuisineAnalytics(cityFilter)
      .then((res) => {
        setTotalUnique(res.totalUniqueCuisines);
        setCuisines(res.cuisines);
        if (selectedCuisines.length === 0 && res.cuisines.length >= 3) {
          setSelectedCuisines([
            res.cuisines[0].cuisine,
            res.cuisines[1].cuisine,
            res.cuisines[2].cuisine,
          ]);
        }
      })
      .catch((err) => {
        onNotify('error', err instanceof Error ? err.message : 'Failed to load cuisine analytics.');
      })
      .finally(() => setLoading(false));
  }, [cityFilter, refreshTick]);

  const top20 = useMemo(() => cuisines.slice(0, 20), [cuisines]);
  const topRated = useMemo(
    () => [...cuisines].filter((c) => c.restaurantCount >= 4).sort((a, b) => b.avgRating - a.avgRating).slice(0, 12),
    [cuisines]
  );
  const topCost = useMemo(
    () => [...cuisines].filter((c) => c.restaurantCount >= 4).sort((a, b) => b.avgCost - a.avgCost).slice(0, 12),
    [cuisines]
  );
  const top8Distribution = useMemo(() => cuisines.slice(0, 8), [cuisines]);
  const compared = useMemo(
    () => cuisines.filter((c) => selectedCuisines.includes(c.cuisine)),
    [cuisines, selectedCuisines]
  );

  const toggleCuisine = (name: string) => {
    setSelectedCuisines((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  if (loading && cuisines.length === 0) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Cuisine Analytics</h1>
          <p className="text-sm text-slate-600 mt-1">
            Individual cuisine extraction across comma-separated multi-cuisine restaurants using exploded cuisine modeling.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <label className="text-xs font-medium text-slate-600">City Scope:</label>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium"
          >
            <option value="All">All Cities</option>
            {availableCities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Unique Cuisine Categories" value={totalUnique} detail="Split from comma-separated fields" accent />
        <KpiCard
          label="Most Popular Cuisine"
          value={cuisines[0]?.cuisine || '-'}
          detail={cuisines[0] ? `${cuisines[0].restaurantCount} restaurants (${cuisines[0].sharePct}%)` : undefined}
        />
        <KpiCard
          label="Top-Rated Cuisine"
          value={topRated[0]?.cuisine || '-'}
          detail={topRated[0] ? `Avg rating ${topRated[0].avgRating}/5.0` : undefined}
        />
        <KpiCard
          label="Highest Average Cost"
          value={topCost[0]?.cuisine || '-'}
          detail={topCost[0] ? `Avg ${topCost[0].avgCost.toLocaleString()} for two` : undefined}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Top 20 Cuisines by Restaurant Count</h2>
          <p className="text-xs text-slate-500 mb-4">Frequency across individual normalized cuisine tags</p>
          <div className="h-[380px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top20} layout="vertical" margin={{ top: 5, right: 20, left: 25, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="category" dataKey="cuisine" width={110} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip />
                <Bar dataKey="restaurantCount" name="Restaurants" fill="#E23744" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Cuisine Distribution (Top 8 Share)</h2>
          <p className="text-xs text-slate-500 mb-4">Proportion of top 8 cuisines in selected scope</p>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={top8Distribution}
                  dataKey="restaurantCount"
                  nameKey="cuisine"
                  innerRadius={56}
                  outerRadius={95}
                  paddingAngle={2}
                >
                  {top8Distribution.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs pt-3 border-t border-slate-100 tabular-nums">
            {top8Distribution.map((item, idx) => (
              <div key={item.cuisine} className="flex items-center justify-between">
                <span className="truncate text-slate-700">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 align-middle"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {item.cuisine}
                </span>
                <span className="font-mono font-medium text-slate-900">{item.sharePct}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Cuisine Rating Comparison</h2>
          <p className="text-xs text-slate-500 mb-4">Highest average ratings (cuisines with 4+ restaurants)</p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topRated} margin={{ top: 5, right: 16, left: 0, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="cuisine" angle={-30} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#334155' }} />
                <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="avgRating" name="Avg Rating" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Cuisine Price Comparison</h2>
          <p className="text-xs text-slate-500 mb-4">Average cost for two across top cuisines</p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCost} margin={{ top: 5, right: 16, left: 0, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="cuisine" angle={-30} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="avgCost" name="Avg Cost" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Interactive Cuisine Comparison */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Cuisine Comparison Matrix</h2>
          <p className="text-xs text-slate-500">Select cuisines to compare popularity, rating, cost, and top city</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {cuisines.slice(0, 24).map((c) => {
            const active = selectedCuisines.includes(c.cuisine);
            return (
              <button
                key={c.cuisine}
                onClick={() => toggleCuisine(c.cuisine)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {active ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{c.cuisine}</span>
              </button>
            );
          })}
        </div>

        {compared.length > 0 && (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Cuisine</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Restaurants</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Share %</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Avg Rating</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Avg Cost (2)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Online Delivery %</th>
                  <th className="py-2.5 px-4 font-semibold">Top City</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Total Votes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {compared.map((c) => (
                  <tr key={c.cuisine} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{c.cuisine}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.restaurantCount}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.sharePct}%</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {c.avgRating.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.avgCost.toLocaleString()}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.onlineDeliveryPct}%</td>
                    <td className="py-2.5 px-4 text-slate-700">{c.topCity}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.totalVotes.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
