import { useEffect, useState } from 'react';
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
import { RotateCcw, SlidersHorizontal, ArrowUpRight } from 'lucide-react';
import { api } from '../services/api';
import { KpiCard } from '../components/KpiCard';
import type { DashboardFilters, DashboardSummary, RestaurantRecord } from '../types/zomato';

interface OverviewPageProps {
  refreshTick: number;
  onSelectRestaurant: (r: RestaurantRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const DEFAULT_FILTERS: DashboardFilters = {
  country: 'All',
  city: 'All',
  minRating: 0,
  maxRating: 5,
  priceRange: 0,
  cuisine: 'All',
  onlineDelivery: 'All',
  tableBooking: 'All',
};

const DELIVERY_COLORS = ['#E23744', '#CBD5E1'];
const BOOKING_COLORS = ['#0F172A', '#CBD5E1'];

export function OverviewPage({ refreshTick, onSelectRestaurant, onNotify }: OverviewPageProps) {
  const [filters, setFilters] = useState<DashboardFilters>(DEFAULT_FILTERS);
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getDashboardSummary(filters)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          const msg = err instanceof Error ? err.message : 'Failed to load dashboard summary.';
          setError(msg);
          onNotify('error', msg);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, refreshTick]);

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const hasActiveFilters =
    filters.country !== 'All' ||
    filters.city !== 'All' ||
    (filters.minRating ?? 0) > 0 ||
    (filters.maxRating ?? 5) < 5 ||
    (filters.priceRange ?? 0) > 0 ||
    filters.cuisine !== 'All' ||
    filters.onlineDelivery !== 'All' ||
    filters.tableBooking !== 'All';

  if (error && !data) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-8 text-center">
        <h2 className="text-lg font-bold text-slate-900">Unable to load dashboard analytics</h2>
        <p className="text-sm text-slate-600 mt-1">{error}</p>
        <button
          onClick={resetFilters}
          className="mt-4 px-4 py-2 text-sm font-medium bg-[#E23744] text-white rounded-lg hover:bg-[#c82834]"
        >
          Retry & Reset Filters
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Overview Dashboard</h1>
          <p className="text-sm text-slate-600 mt-1">
            Interactive analytical overview across cities, cuisines, ratings, costs, and delivery availability.
          </p>
        </div>
        {hasActiveFilters && (
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-800 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      {/* Interactive Filters */}
      <section className="bg-white border border-slate-200 rounded-xl p-4" aria-label="Dashboard Filters">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-3">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#E23744]" />
          <span>Interactive Analytics Filters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Country</label>
            <select
              value={filters.country || 'All'}
              onChange={(e) => setFilters((f) => ({ ...f, country: e.target.value, city: 'All' }))}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="All">All Countries</option>
              {data?.filterOptions.countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">City</label>
            <select
              value={filters.city || 'All'}
              onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="All">All Cities</option>
              {data?.filterOptions.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Cuisine</label>
            <select
              value={filters.cuisine || 'All'}
              onChange={(e) => setFilters((f) => ({ ...f, cuisine: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="All">All Cuisines</option>
              {data?.filterOptions.cuisines.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Price Range</label>
            <select
              value={filters.priceRange ?? 0}
              onChange={(e) => setFilters((f) => ({ ...f, priceRange: Number(e.target.value) }))}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value={0}>All Price Tiers</option>
              <option value={1}>Tier 1 (Budget)</option>
              <option value={2}>Tier 2 (Moderate)</option>
              <option value={3}>Tier 3 (Upscale)</option>
              <option value={4}>Tier 4 (Fine Dining)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Rating Range ({filters.minRating?.toFixed(1)} - {filters.maxRating?.toFixed(1)})
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={5}
                step={0.5}
                value={filters.minRating ?? 0}
                onChange={(e) => setFilters((f) => ({ ...f, minRating: Number(e.target.value) }))}
                className="w-1/2 px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
                aria-label="Minimum rating"
              />
              <input
                type="number"
                min={0}
                max={5}
                step={0.5}
                value={filters.maxRating ?? 5}
                onChange={(e) => setFilters((f) => ({ ...f, maxRating: Number(e.target.value) }))}
                className="w-1/2 px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg tabular-nums"
                aria-label="Maximum rating"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Online Delivery</label>
            <select
              value={filters.onlineDelivery || 'All'}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  onlineDelivery: e.target.value as DashboardFilters['onlineDelivery'],
                }))
              }
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="All">All</option>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Table Booking</label>
            <select
              value={filters.tableBooking || 'All'}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  tableBooking: e.target.value as DashboardFilters['tableBooking'],
                }))
              }
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="All">All</option>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
            </select>
          </div>
        </div>
      </section>

      {/* 8 Dynamic KPI Cards */}
      {loading && !data ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 h-[104px] animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KpiCard
              label="Total Restaurants"
              value={data.kpis.totalRestaurants.toLocaleString()}
              detail={`${data.kpis.ratedCount.toLocaleString()} rated · ${data.kpis.unratedCount.toLocaleString()} unrated`}
              accent
            />
            <KpiCard
              label="Average Rating"
              value={data.kpis.averageRating.toFixed(2)}
              detail="Out of 5.0 (rated venues)"
            />
            <KpiCard
              label="Total Cities"
              value={data.kpis.totalCities.toLocaleString()}
              detail="Distinct urban markets"
            />
            <KpiCard
              label="Total Countries"
              value={data.kpis.totalCountries.toLocaleString()}
              detail="Active geographies"
            />
            <KpiCard
              label="Total Cuisines"
              value={data.kpis.totalCuisines.toLocaleString()}
              detail="Unique individual categories"
            />
            <KpiCard
              label="Average Cost for Two"
              value={data.kpis.averageCostForTwo.toLocaleString()}
              detail={
                data.kpis.hasMultipleCurrencies
                  ? `${data.kpis.primaryCurrency} (primary)`
                  : data.kpis.primaryCurrency
              }
            />
            <KpiCard
              label="Total Votes"
              value={data.kpis.totalVotes.toLocaleString()}
              detail="Cumulative user reviews"
            />
            <KpiCard
              label="Online Delivery"
              value={`${data.kpis.onlineDeliveryPct}%`}
              detail={`${data.kpis.tableBookingPct}% offer table booking`}
            />
          </div>

          {/* Empty state if 0 matching rows */}
          {data.kpis.totalRestaurants === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <h3 className="text-base font-semibold text-slate-900">No restaurants match the selected filters</h3>
              <p className="text-sm text-slate-600 mt-1">
                Adjust your country, city, cuisine, or rating thresholds to inspect analytical distributions.
              </p>
              <button
                onClick={resetFilters}
                className="mt-4 px-4 py-2 text-xs font-semibold bg-[#E23744] text-white rounded-lg hover:bg-[#c82834]"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              {/* Row 1 Charts: Restaurants by City & Top 10 Cuisines */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Restaurants by City</h2>
                      <p className="text-xs text-slate-500">Top cities ranked by venue count</p>
                    </div>
                  </div>
                  <div className="h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.charts.restaurantsByCity}
                        layout="vertical"
                        margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis
                          type="category"
                          dataKey="city"
                          width={100}
                          tick={{ fontSize: 11, fill: '#334155' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0F172A',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" name="Restaurants" fill="#E23744" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="mb-4">
                    <h2 className="text-base font-bold text-slate-900">Top 10 Cuisines</h2>
                    <p className="text-xs text-slate-500">
                      Extracted from individual comma-separated cuisine labels
                    </p>
                  </div>
                  <div className="h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.charts.topCuisines}
                        layout="vertical"
                        margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis
                          type="category"
                          dataKey="cuisine"
                          width={110}
                          tick={{ fontSize: 11, fill: '#334155' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0F172A',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" name="Restaurants" fill="#0F172A" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Row 2 Charts: Rating Distribution & Cost Distribution */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="mb-4">
                    <h2 className="text-base font-bold text-slate-900">Rating Distribution</h2>
                    <p className="text-xs text-slate-500">Breakdown across Zomato rating categories</p>
                  </div>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.charts.ratingDistribution} margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#334155' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0F172A',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" name="Restaurants" fill="#2563EB" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="mb-4">
                    <h2 className="text-base font-bold text-slate-900">Cost Distribution</h2>
                    <p className="text-xs text-slate-500">
                      Average cost for two ({data.kpis.primaryCurrency})
                    </p>
                  </div>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.charts.costDistribution} margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#334155' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0F172A',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="count" name="Restaurants" fill="#059669" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Row 3 Charts: Online Delivery Donut, Table Booking Donut, Votes by Rating Category */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h2 className="text-base font-bold text-slate-900">Online Delivery</h2>
                  <p className="text-xs text-slate-500 mb-3">Share of venues supporting online orders</p>
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.charts.onlineDelivery}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {data.charts.onlineDelivery.map((_, idx) => (
                            <Cell key={idx} fill={DELIVERY_COLORS[idx % DELIVERY_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 tabular-nums">
                    {data.charts.onlineDelivery.map((item, idx) => (
                      <div key={item.name}>
                        <span className="text-slate-500">{idx === 0 ? 'Available' : 'Unavailable'}: </span>
                        <span className="font-semibold text-slate-900">
                          {item.value.toLocaleString()} ({item.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h2 className="text-base font-bold text-slate-900">Table Booking Availability</h2>
                  <p className="text-xs text-slate-500 mb-3">Venues with advance reservation support</p>
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.charts.tableBooking}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {data.charts.tableBooking.map((_, idx) => (
                            <Cell key={idx} fill={BOOKING_COLORS[idx % BOOKING_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 tabular-nums">
                    {data.charts.tableBooking.map((item, idx) => (
                      <div key={item.name}>
                        <span className="text-slate-500">{idx === 0 ? 'Available' : 'Unavailable'}: </span>
                        <span className="font-semibold text-slate-900">
                          {item.value.toLocaleString()} ({item.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h2 className="text-base font-bold text-slate-900">Votes by Rating Category</h2>
                  <p className="text-xs text-slate-500 mb-3">Cumulative customer engagement by tier</p>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.charts.votesByRatingCategory}
                        margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#334155' }} />
                        <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0F172A',
                            border: 'none',
                            borderRadius: '8px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="totalVotes" name="Total Votes" fill="#D97706" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Top 10 Rated Restaurants + Dynamic Key Insights */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Top 10 Rated Restaurants</h2>
                      <p className="text-xs text-slate-500">Click any row to inspect complete venue metadata</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">#</th>
                          <th className="py-2.5 px-4 font-semibold">Restaurant</th>
                          <th className="py-2.5 px-4 font-semibold">City</th>
                          <th className="py-2.5 px-4 font-semibold">Cuisines</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Rating</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Votes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.topRatedRestaurants.map((r, idx) => (
                          <tr
                            key={r.restaurant_id}
                            onClick={() => onSelectRestaurant(r)}
                            className="hover:bg-slate-50 cursor-pointer transition-colors"
                          >
                            <td className="py-2.5 px-4 font-mono text-xs text-slate-400 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-900">
                              <span className="inline-flex items-center gap-1">
                                {r.restaurant_name}
                                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">{r.city}</td>
                            <td className="py-2.5 px-4 text-slate-600 max-w-[200px] truncate">{r.cuisines}</td>
                            <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                              {r.aggregate_rating.toFixed(1)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums">
                              {r.votes.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h2 className="text-base font-bold text-slate-900">Key Analytical Insights</h2>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Dynamically computed from active filter selection
                  </p>
                  <ul className="space-y-3">
                    {data.insights.map((insight, i) => (
                      <li
                        key={i}
                        className="text-sm text-slate-700 leading-relaxed pb-3 border-b border-slate-100 last:border-0 last:pb-0"
                      >
                        <span className="font-mono text-xs font-semibold text-[#E23744] mr-2">
                          0{i + 1}.
                        </span>
                        {insight}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
