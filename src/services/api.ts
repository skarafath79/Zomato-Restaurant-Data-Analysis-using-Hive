import type {
  CityMetric,
  CostAnalyticsData,
  CuisineMetric,
  DashboardFilters,
  DashboardSummary,
  DatasetInfo,
  HadoopConfig,
  HadoopStatus,
  HiveQueryResult,
  QueryHistoryItem,
  RatingAnalyticsData,
  RestaurantRecord,
} from '../types/zomato';

const API_BASE = import.meta.env.VITE_API_URL || '';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, options);
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    if (contentType.includes('application/json')) {
      const data = await res.json();
      throw new Error(data.error || `Request failed with HTTP ${res.status}`);
    }
    throw new Error(`Request failed with HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== 'All') {
      sp.set(k, String(v));
    }
  });
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export const api = {
  health: () =>
    request<{
      status: string;
      backend: string;
      mode: 'DEMO' | 'BIG_DATA';
      datasetFile: string;
      activeRecords: number;
      timestamp: string;
    }>('/api/health'),

  getDatasetInfo: () => request<DatasetInfo>('/api/dataset/info'),

  uploadDataset: (file: File, onProgress?: (pct: number) => void): Promise<{ message: string; dataset: DatasetInfo }> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/api/dataset/upload`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data);
          } else {
            reject(new Error(data.error || `Upload failed (${xhr.status})`));
          }
        } catch {
          reject(new Error('Invalid server response during upload.'));
        }
      };
      xhr.onerror = () => reject(new Error('Network error while uploading CSV.'));
      const form = new FormData();
      form.append('file', file);
      xhr.send(form);
    }),

  loadSampleDataset: () =>
    request<{ message: string; dataset: DatasetInfo }>('/api/dataset/load-sample', { method: 'POST' }),

  cleanDataset: () =>
    request<{ message: string; dataset: DatasetInfo }>('/api/dataset/clean', { method: 'POST' }),

  getDatasetPreview: (mode: 'original' | 'cleaned', page = 1, limit = 20) =>
    request<{
      mode: 'original' | 'cleaned';
      columns: string[];
      rows: Record<string, unknown>[];
      total: number;
      page: number;
      limit: number;
    }>(`/api/dataset/preview?mode=${mode}&page=${page}&limit=${limit}`),

  getDashboardSummary: (filters: DashboardFilters) =>
    request<DashboardSummary>(
      `/api/dashboard/summary${toQueryString({
        country: filters.country,
        city: filters.city,
        minRating: filters.minRating,
        maxRating: filters.maxRating,
        priceRange: filters.priceRange,
        cuisine: filters.cuisine,
        onlineDelivery: filters.onlineDelivery,
        tableBooking: filters.tableBooking,
      })}`
    ),

  getCityAnalytics: () => request<{ cities: CityMetric[] }>('/api/analytics/cities'),

  getCuisineAnalytics: (city?: string) =>
    request<{ totalUniqueCuisines: number; cuisines: CuisineMetric[] }>(
      `/api/analytics/cuisines${toQueryString({ city })}`
    ),

  getRatingAnalytics: () => request<RatingAnalyticsData>('/api/analytics/ratings'),

  getCostAnalytics: (params: {
    currency?: string;
    minCost?: number;
    maxCost?: number;
    priceRange?: number;
  }) => request<CostAnalyticsData>(`/api/analytics/cost${toQueryString(params)}`),

  getRestaurants: (params: {
    search?: string;
    country?: string;
    city?: string;
    cuisine?: string;
    minRating?: number;
    priceRange?: number;
    onlineDelivery?: string;
    tableBooking?: string;
    ratingText?: string;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }) =>
    request<{
      items: RestaurantRecord[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/api/restaurants${toQueryString(params)}`),

  getRestaurantById: (id: number) => request<RestaurantRecord>(`/api/restaurants/${id}`),

  executeHiveQuery: (query: string) =>
    request<HiveQueryResult>('/api/hive/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    }),

  getHiveStatus: () => request<HadoopStatus>('/api/hive/status'),

  testHadoopConnection: (config: Partial<HadoopConfig>) =>
    request<HadoopStatus>('/api/hadoop/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    }),

  uploadToHdfs: () =>
    request<{
      uploaded: boolean;
      mode: 'DEMO' | 'BIG_DATA';
      hdfsTarget: string;
      message: string;
      generatedCommands: string[];
    }>('/api/hadoop/upload', { method: 'POST' }),

  getQueryHistory: () => request<{ history: QueryHistoryItem[] }>('/api/query/history'),

  clearQueryHistory: () => request<{ message: string; history: QueryHistoryItem[] }>('/api/query/history/clear', { method: 'POST' }),

  getFullReportData: () =>
    request<{
      projectTitle: string;
      generatedAt: string;
      dataset: DatasetInfo;
      summary: DashboardSummary;
      cities: CityMetric[];
      cuisines: CuisineMetric[];
      ratings: RatingAnalyticsData;
      cost: CostAnalyticsData;
      queryHistory: QueryHistoryItem[];
    }>('/api/reports/export'),

  downloadUrl(path: string): string {
    return `${API_BASE}${path}`;
  },
};

export function triggerFileDownload(url: string, filename?: string) {
  const link = document.createElement('a');
  link.href = url;
  if (filename) link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadCsvFromObjects(filename: string, columns: string[], rows: Record<string, unknown>[]) {
  const escape = (v: unknown) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [
    columns.join(','),
    ...rows.map((r) => columns.map((c) => escape(r[c])).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  triggerFileDownload(url, filename);
  URL.revokeObjectURL(url);
}
