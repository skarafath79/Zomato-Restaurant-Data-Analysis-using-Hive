import { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Search, Plus, X } from 'lucide-react';
import { api } from '../services/api';
import { KpiCard } from '../components/KpiCard';
import type { CityMetric } from '../types/zomato';

interface CityAnalyticsPageProps {
  refreshTick: number;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function CityAnalyticsPage({ refreshTick, onNotify }: CityAnalyticsPageProps) {
  const [cities, setCities] = useState<CityMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [citySearch, setCitySearch] = useState('');
  const [selectedCities, setSelectedCities] = useState<string[]>([]);

  useEffect(() => {
    setLoading(true);
    api
      .getCityAnalytics()
      .then((res) => {
        setCities(res.cities);
        if (selectedCities.length === 0 && res.cities.length >= 3) {
          setSelectedCities([res.cities[0].city, res.cities[1].city, res.cities[2].city]);
        }
      })
      .catch((err) => {
        onNotify('error', err instanceof Error ? err.message : 'Failed to load city analytics.');
      })
      .finally(() => setLoading(false));
  }, [refreshTick]);

  const top15 = useMemo(() => cities.slice(0, 15), [cities]);
  const topRatedCity = useMemo(
    () => [...cities].filter((c) => c.ratedCount >= 3).sort((a, b) => b.avgRating - a.avgRating)[0],
    [cities]
  );
  const highestDeliveryCity = useMemo(
    () => [...cities].filter((c) => c.restaurantCount >= 3).sort((a, b) => b.onlineDeliveryPct - a.onlineDeliveryPct)[0],
    [cities]
  );

  const filteredCityPicker = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    return cities.filter((c) => !q || c.city.toLowerCase().includes(q) || c.country.toLowerCase().includes(q));
  }, [cities, citySearch]);

  const comparedData = useMemo(
    () => cities.filter((c) => selectedCities.includes(c.city)),
    [cities, selectedCities]
  );

  const toggleCitySelection = (cityName: string) => {
    setSelectedCities((prev) =>
      prev.includes(cityName) ? prev.filter((c) => c !== cityName) : [...prev, cityName]
    );
  };

  if (loading && cities.length === 0) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">City Analytics</h1>
        <p className="text-sm text-slate-600 mt-1">
          Compare restaurant density, average ratings, cost for two, online delivery penetration, and votes across cities.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Cities Analyzed" value={cities.length} detail="Active urban markets" accent />
        <KpiCard
          label="Most Restaurant-Dense City"
          value={cities[0]?.city || '-'}
          detail={cities[0] ? `${cities[0].restaurantCount} restaurants` : undefined}
        />
        <KpiCard
          label="Top-Rated City"
          value={topRatedCity?.city || '-'}
          detail={topRatedCity ? `Avg rating ${topRatedCity.avgRating}/5.0` : undefined}
        />
        <KpiCard
          label="Highest Online Delivery"
          value={highestDeliveryCity?.city || '-'}
          detail={highestDeliveryCity ? `${highestDeliveryCity.onlineDeliveryPct}% delivery enabled` : undefined}
        />
      </div>

      {/* 4 City Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Top 15 Cities by Restaurants</h2>
          <p className="text-xs text-slate-500 mb-4">Distribution of restaurants per city</p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top15} margin={{ top: 5, right: 16, left: 0, bottom: 35 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="city" angle={-30} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="restaurantCount" name="Restaurants" fill="#E23744" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Average Rating by City</h2>
          <p className="text-xs text-slate-500 mb-4">Aggregate rating mean (rated venues)</p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top15} margin={{ top: 5, right: 16, left: 0, bottom: 35 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="city" angle={-30} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#334155' }} />
                <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="avgRating" name="Avg Rating" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">City vs Average Cost</h2>
          <p className="text-xs text-slate-500 mb-4">Mean cost for two in local currency</p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top15} margin={{ top: 5, right: 16, left: 0, bottom: 35 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="city" angle={-30} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="avgCost" name="Avg Cost" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">City vs Total Votes</h2>
          <p className="text-xs text-slate-500 mb-4">Total customer engagement volume</p>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top15} margin={{ top: 5, right: 16, left: 0, bottom: 35 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="city" angle={-30} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="totalVotes" name="Total Votes" fill="#0F172A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Multi-City Comparison Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Searchable City Comparison</h2>
            <p className="text-xs text-slate-500">
              Select two or more cities to compare performance metrics side-by-side
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={citySearch}
              onChange={(e) => setCitySearch(e.target.value)}
              placeholder="Filter cities to add or remove..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {filteredCityPicker.map((c) => {
            const active = selectedCities.includes(c.city);
            return (
              <button
                key={c.city}
                onClick={() => toggleCitySelection(c.city)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {active ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{c.city}</span>
              </button>
            );
          })}
        </div>

        {comparedData.length < 2 ? (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Select at least two cities above to compare their metrics side-by-side.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">City</th>
                  <th className="py-2.5 px-4 font-semibold">Country</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Restaurants</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Avg Rating</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Avg Cost (Local)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Online Delivery %</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Table Booking %</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Total Votes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparedData.map((c) => (
                  <tr key={c.city} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{c.city}</td>
                    <td className="py-2.5 px-4 text-slate-600">{c.country}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.restaurantCount}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {c.avgRating.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {c.avgCost.toLocaleString()} ({c.primaryCurrency})
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.onlineDeliveryPct}%</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.tableBookingPct}%</td>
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
