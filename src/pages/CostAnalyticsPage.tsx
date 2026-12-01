import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ZAxis,
} from 'recharts';
import { Info } from 'lucide-react';
import { api } from '../services/api';
import { KpiCard } from '../components/KpiCard';
import type { CostAnalyticsData } from '../types/zomato';

interface CostAnalyticsPageProps {
  refreshTick: number;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function CostAnalyticsPage({ refreshTick, onNotify }: CostAnalyticsPageProps) {
  const [currency, setCurrency] = useState<string>('');
  const [minCost, setMinCost] = useState<string>('');
  const [maxCost, setMaxCost] = useState<string>('');
  const [priceRange, setPriceRange] = useState<number>(0);
  const [data, setData] = useState<CostAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getCostAnalytics({
        currency: currency || undefined,
        minCost: minCost ? Number(minCost) : undefined,
        maxCost: maxCost ? Number(maxCost) : undefined,
        priceRange: priceRange || undefined,
      })
      .then((res) => {
        setData(res);
        if (!currency && res.selectedCurrency) {
          setCurrency(res.selectedCurrency);
        }
      })
      .catch((err) => {
        onNotify('error', err instanceof Error ? err.message : 'Failed to load cost analytics.');
      })
      .finally(() => setLoading(false));
  }, [currency, minCost, maxCost, priceRange, refreshTick]);

  if (loading && !data) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Cost Analytics</h1>
        <p className="text-sm text-slate-600 mt-1">
          Analyze dining cost for two, price range tiers, and cost-versus-rating correlation by currency.
        </p>
      </div>

      {/* Currency Limitation Explanation */}
      {data.hasMultipleCurrencies && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
          <Info className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Multi-Currency Dataset Detected ({data.currencies.length} currencies)</p>
            <p className="mt-1 leading-relaxed">
              Monetary values across Indian Rupees, US Dollars, Emirati Dirhams, Pounds, and other currencies are never blindly combined without exchange-rate normalization. Select a specific currency below to compute exact cost averages, medians, and ranges.
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Currency Scope</label>
          <select
            value={data.selectedCurrency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium"
          >
            {data.currencies.map((c) => (
              <option key={c.currency} value={c.currency}>
                {c.currency} ({c.count} venues)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Price Range Tier</label>
          <select
            value={priceRange}
            onChange={(e) => setPriceRange(Number(e.target.value))}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value={0}>All Price Tiers (1 - 4)</option>
            <option value={1}>Tier 1 (Budget)</option>
            <option value={2}>Tier 2 (Moderate)</option>
            <option value={3}>Tier 3 (Upscale)</option>
            <option value={4}>Tier 4 (Fine Dining)</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Minimum Cost for Two</label>
          <input
            type="number"
            min={0}
            value={minCost}
            onChange={(e) => setMinCost(e.target.value)}
            placeholder="e.g. 300"
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Maximum Cost for Two</label>
          <input
            type="number"
            min={0}
            value={maxCost}
            onChange={(e) => setMaxCost(e.target.value)}
            placeholder="e.g. 2500"
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
          />
        </div>
      </div>

      {/* Cost KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Average Cost for Two"
          value={data.stats.avgCost.toLocaleString()}
          detail={`${data.selectedCurrency} (${data.stats.count} venues)`}
          accent
        />
        <KpiCard label="Median Cost for Two" value={data.stats.medianCost.toLocaleString()} detail={data.selectedCurrency} />
        <KpiCard label="Minimum Cost" value={data.stats.minCost.toLocaleString()} detail={data.selectedCurrency} />
        <KpiCard label="Maximum Cost" value={data.stats.maxCost.toLocaleString()} detail={data.selectedCurrency} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Price Range Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Restaurant counts across Zomato price tiers (1 to 4)</p>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.priceRangeDistribution} margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="count" name="Restaurants" fill="#E23744" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Cost vs Rating Correlation</h2>
          <p className="text-xs text-slate-500 mb-4">
            Average cost for two plotted against aggregate rating ({data.selectedCurrency})
          </p>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" dataKey="cost" name="Cost for Two" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="number" dataKey="rating" name="Rating" domain={[1.5, 5]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <ZAxis type="number" dataKey="votes" range={[25, 220]} name="Votes" />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Scatter name="Restaurants" data={data.costVsRating} fill="#2563EB" fillOpacity={0.7} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Average Cost by City</h2>
          <p className="text-xs text-slate-500 mb-4">Cities ranked by mean cost for two ({data.selectedCurrency})</p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.costByCity} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="category" dataKey="city" width={95} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip />
                <Bar dataKey="avgCost" name="Avg Cost" fill="#059669" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Average Cost by Cuisine</h2>
          <p className="text-xs text-slate-500 mb-4">Cuisines with highest average cost (4+ venues)</p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.costByCuisine} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="category" dataKey="cuisine" width={105} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip />
                <Bar dataKey="avgCost" name="Avg Cost" fill="#0F172A" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
