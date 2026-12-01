import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { api } from '../services/api';
import { KpiCard } from '../components/KpiCard';
import type { RatingAnalyticsData, RestaurantRecord } from '../types/zomato';

interface RatingAnalyticsPageProps {
  refreshTick: number;
  onSelectRestaurant: (r: RestaurantRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function RatingAnalyticsPage({
  refreshTick,
  onSelectRestaurant,
  onNotify,
}: RatingAnalyticsPageProps) {
  const [data, setData] = useState<RatingAnalyticsData | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Excellent');
  const [categoryRestaurants, setCategoryRestaurants] = useState<RestaurantRecord[]>([]);
  const [loadingCategory, setLoadingCategory] = useState(false);

  useEffect(() => {
    api
      .getRatingAnalytics()
      .then((res) => setData(res))
      .catch((err) => {
        onNotify('error', err instanceof Error ? err.message : 'Failed to load rating analytics.');
      });
  }, [refreshTick]);

  useEffect(() => {
    setLoadingCategory(true);
    api
      .getRestaurants({ ratingText: selectedCategory, limit: 25, sortBy: 'votes', sortDir: 'desc' })
      .then((res) => setCategoryRestaurants(res.items))
      .catch(() => {})
      .finally(() => setLoadingCategory(false));
  }, [selectedCategory, refreshTick]);

  if (!data) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Rating Analytics</h1>
        <p className="text-sm text-slate-600 mt-1">
          Distribution across Excellent, Very Good, Good, Average, Poor, and Not Rated categories. Click any tier to inspect restaurants.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Overall Average Rating" value={data.averageRating.toFixed(2)} detail="Across rated venues" accent />
        <KpiCard label="Rated Restaurants" value={data.ratedCount.toLocaleString()} detail="Rating > 0.0" />
        <KpiCard label="Not Rated Restaurants" value={data.unratedCount.toLocaleString()} detail="Separated unrated records" />
        <KpiCard
          label="Top Rating Category"
          value={
            [...data.categories].sort((a, b) => b.count - a.count)[0]?.category || '-'
          }
          detail={`${[...data.categories].sort((a, b) => b.count - a.count)[0]?.percentage || 0}% of total`}
        />
      </div>

      {/* Category Selector & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Interactive Rating Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Click a bar or category button to filter the restaurant table below</p>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categories} margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Restaurants"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const cat = (entry as unknown as { payload?: { category?: string }; category?: string })?.payload?.category
                      ?? (entry as unknown as { category?: string })?.category;
                    if (cat) setSelectedCategory(String(cat));
                  }}
                >
                  {data.categories.map((entry) => (
                    <Cell
                      key={entry.category}
                      fill={entry.category === selectedCategory ? '#E23744' : entry.color}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900">Rating Category Breakdown</h2>
          <p className="text-xs text-slate-500 mb-3">Select a category to explore venues</p>
          <div className="space-y-2">
            {data.categories.map((cat) => {
              const active = cat.category === selectedCategory;
              return (
                <button
                  key={cat.category}
                  onClick={() => setSelectedCategory(cat.category)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="font-semibold">{cat.category}</span>
                  <span className="font-mono tabular-nums">
                    {cat.count} ({cat.percentage}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Associated Restaurants */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Restaurants in Category: {selectedCategory}
            </h2>
            <p className="text-xs text-slate-500">Top 25 venues sorted by votes (click row for full details)</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Restaurant</th>
                <th className="py-2.5 px-4 font-semibold">City</th>
                <th className="py-2.5 px-4 font-semibold">Cuisines</th>
                <th className="py-2.5 px-4 font-semibold text-right">Rating</th>
                <th className="py-2.5 px-4 font-semibold text-right">Cost (2)</th>
                <th className="py-2.5 px-4 font-semibold text-right">Votes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingCategory ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Loading restaurants...
                  </td>
                </tr>
              ) : categoryRestaurants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No restaurants found in "{selectedCategory}".
                  </td>
                </tr>
              ) : (
                categoryRestaurants.map((r) => (
                  <tr
                    key={r.restaurant_id}
                    onClick={() => onSelectRestaurant(r)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{r.restaurant_name}</td>
                    <td className="py-2.5 px-4 text-slate-700">{r.city}</td>
                    <td className="py-2.5 px-4 text-slate-600 max-w-[260px] truncate">{r.cuisines}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                      {r.aggregate_rating.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {r.average_cost_for_two.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {r.votes.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Top/Lowest Restaurants & Top Cities/Cuisines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">Highest-Rated Cities & Cuisines</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-4">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">Top Cities (3+ Rated Venues)</h3>
              <ul className="space-y-2 text-xs">
                {data.topCitiesByRating.slice(0, 8).map((c) => (
                  <li key={c.city} className="flex justify-between">
                    <span className="font-medium text-slate-800">{c.city}</span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {c.avgRating.toFixed(2)} ({c.restaurantCount})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-4">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">Top Cuisines (5+ Venues)</h3>
              <ul className="space-y-2 text-xs">
                {data.topCuisinesByRating.slice(0, 8).map((c) => (
                  <li key={c.cuisine} className="flex justify-between">
                    <span className="font-medium text-slate-800">{c.cuisine}</span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {c.avgRating.toFixed(2)} ({c.restaurantCount})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">Lowest-Rated Restaurants (Rated &gt; 0)</h2>
          </div>
          <div className="overflow-x-auto max-h-[260px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-4 font-semibold">Restaurant</th>
                  <th className="py-2 px-4 font-semibold">City</th>
                  <th className="py-2 px-4 font-semibold text-right">Rating</th>
                  <th className="py-2 px-4 font-semibold text-right">Votes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.lowestRatedRestaurants.slice(0, 10).map((r) => (
                  <tr
                    key={r.restaurant_id}
                    onClick={() => onSelectRestaurant(r)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-2 px-4 font-medium text-slate-900">{r.restaurant_name}</td>
                    <td className="py-2 px-4 text-slate-600">{r.city}</td>
                    <td className="py-2 px-4 text-right font-mono font-semibold text-red-700 tabular-nums">
                      {r.aggregate_rating.toFixed(1)}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums">{r.votes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
