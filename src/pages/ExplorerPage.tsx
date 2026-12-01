import { useEffect, useState } from 'react';
import { ArrowUpDown, Download, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, triggerFileDownload } from '../services/api';
import type { RestaurantRecord } from '../types/zomato';

interface ExplorerPageProps {
  initialSearch?: string;
  refreshTick: number;
  onSelectRestaurant: (r: RestaurantRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ExplorerPage({
  initialSearch = '',
  refreshTick,
  onSelectRestaurant,
  onNotify,
}: ExplorerPageProps) {
  const [search, setSearch] = useState(initialSearch);
  const [country, setCountry] = useState('All');
  const [city, setCity] = useState('All');
  const [cuisine, setCuisine] = useState('All');
  const [minRating, setMinRating] = useState(0);
  const [priceRange, setPriceRange] = useState(0);
  const [onlineDelivery, setOnlineDelivery] = useState('All');
  const [sortBy, setSortBy] = useState('aggregate_rating');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const [filterOptions, setFilterOptions] = useState<{
    countries: string[];
    cities: string[];
    cuisines: string[];
  }>({ countries: [], cities: [], cuisines: [] });

  const [items, setItems] = useState<RestaurantRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
      setPage(1);
    }
  }, [initialSearch]);

  useEffect(() => {
    api
      .getDashboardSummary({})
      .then((res) => {
        setFilterOptions({
          countries: res.filterOptions.countries,
          cities: res.filterOptions.cities,
          cuisines: res.filterOptions.cuisines,
        });
      })
      .catch(() => {});
  }, [refreshTick]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getRestaurants({
        search,
        country,
        city,
        cuisine,
        minRating,
        priceRange,
        onlineDelivery,
        sortBy,
        sortDir,
        page,
        limit,
      })
      .then((res) => {
        if (active) {
          setItems(res.items);
          setTotal(res.total);
          setTotalPages(res.totalPages);
        }
      })
      .catch((err) => {
        if (active) {
          onNotify('error', err instanceof Error ? err.message : 'Failed to load restaurants');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, country, city, cuisine, minRating, priceRange, onlineDelivery, sortBy, sortDir, page, limit, refreshTick]);

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleExportCsv = () => {
    const sp = new URLSearchParams();
    if (search) sp.set('search', search);
    if (country !== 'All') sp.set('country', country);
    if (city !== 'All') sp.set('city', city);
    if (cuisine !== 'All') sp.set('cuisine', cuisine);
    if (minRating > 0) sp.set('minRating', String(minRating));
    if (priceRange > 0) sp.set('priceRange', String(priceRange));
    if (onlineDelivery !== 'All') sp.set('onlineDelivery', onlineDelivery);
    sp.set('sortBy', sortBy);
    sp.set('sortDir', sortDir);
    sp.set('format', 'csv');
    triggerFileDownload(api.downloadUrl(`/api/restaurants?${sp.toString()}`), 'zomato_filtered_restaurants.csv');
    onNotify('success', `Exported ${total.toLocaleString()} filtered restaurant record(s) to CSV.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Restaurant Explorer</h1>
          <p className="text-sm text-slate-600 mt-1">
            Search, filter, sort, and inspect individual restaurant records. Click any row for full metadata.
          </p>
        </div>
        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E23744] text-white rounded-lg hover:bg-[#c82834] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Filtered CSV</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Search Name / Locality / Cuisine</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. Spice Kitchen, Indiranagar..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Country</label>
          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="All">All Countries</option>
            {filterOptions.countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">City</label>
          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="All">All Cities</option>
            {filterOptions.cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Cuisine</label>
          <select
            value={cuisine}
            onChange={(e) => {
              setCuisine(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="All">All Cuisines</option>
            {filterOptions.cuisines.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Min Rating / Tier</label>
          <div className="flex gap-1.5">
            <select
              value={minRating}
              onChange={(e) => {
                setMinRating(Number(e.target.value));
                setPage(1);
              }}
              className="w-1/2 px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value={0}>Any ★</option>
              <option value={3}>3.0+</option>
              <option value={3.5}>3.5+</option>
              <option value={4}>4.0+</option>
              <option value={4.5}>4.5+</option>
            </select>
            <select
              value={priceRange}
              onChange={(e) => {
                setPriceRange(Number(e.target.value));
                setPage(1);
              }}
              className="w-1/2 px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value={0}>Any $</option>
              <option value={1}>Tier 1</option>
              <option value={2}>Tier 2</option>
              <option value={3}>Tier 3</option>
              <option value={4}>Tier 4</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Online Delivery</label>
          <select
            value={onlineDelivery}
            onChange={(e) => {
              setOnlineDelivery(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="All">All</option>
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="tabular-nums">
            Showing <span className="font-semibold text-slate-900">{items.length}</span> of{' '}
            <span className="font-semibold text-slate-900">{total.toLocaleString()}</span> matching restaurants
          </div>
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs tabular-nums"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                {[
                  { key: 'restaurant_id', label: 'ID', align: 'left' },
                  { key: 'restaurant_name', label: 'Restaurant Name', align: 'left' },
                  { key: 'city', label: 'City', align: 'left' },
                  { key: 'country', label: 'Country', align: 'left' },
                  { key: 'cuisines', label: 'Cuisines', align: 'left', noSort: true },
                  { key: 'aggregate_rating', label: 'Rating', align: 'right' },
                  { key: 'rating_text', label: 'Category', align: 'left', noSort: true },
                  { key: 'average_cost_for_two', label: 'Cost (2)', align: 'right' },
                  { key: 'price_range', label: 'Tier', align: 'right' },
                  { key: 'has_online_delivery', label: 'Delivery', align: 'center', noSort: true },
                  { key: 'has_table_booking', label: 'Booking', align: 'center', noSort: true },
                  { key: 'votes', label: 'Votes', align: 'right' },
                ].map((col) => (
                  <th
                    key={col.key}
                    className={`py-2.5 px-3 font-semibold whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                    }`}
                  >
                    {col.noSort ? (
                      col.label
                    ) : (
                      <button
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        <span>{col.label}</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={12} className="py-3 px-3">
                      <div className="h-4 bg-slate-100 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-slate-500">
                    No restaurants match your current filters.
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr
                    key={r.restaurant_id}
                    onClick={() => onSelectRestaurant(r)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums">{r.restaurant_id}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 max-w-[180px] truncate">
                      {r.restaurant_name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{r.city}</td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{r.country}</td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-[180px] truncate" title={r.cuisines}>
                      {r.cuisines}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {r.aggregate_rating.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{r.rating_text}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-800 tabular-nums">
                      {r.average_cost_for_two.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                      {r.price_range}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={r.has_online_delivery === 'Yes' ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                        {r.has_online_delivery}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={r.has_table_booking === 'Yes' ? 'text-slate-900 font-medium' : 'text-slate-400'}>
                        {r.has_table_booking}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums">
                      {r.votes.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <div className="tabular-nums">
            Page {page} of {totalPages}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
