export type NavPage =
  | 'overview'
  | 'explorer'
  | 'cities'
  | 'cuisines'
  | 'ratings'
  | 'cost'
  | 'hive'
  | 'dataset'
  | 'reports'
  | 'architecture'
  | 'about';

export interface RestaurantRecord {
  restaurant_id: number;
  restaurant_name: string;
  country_code: number;
  country: string;
  city: string;
  address: string;
  locality: string;
  longitude: number;
  latitude: number;
  cuisines: string;
  cuisine_list: string[];
  average_cost_for_two: number;
  currency: string;
  has_table_booking: 'Yes' | 'No';
  has_online_delivery: 'Yes' | 'No';
  price_range: number;
  aggregate_rating: number;
  rating_color: string;
  rating_text: 'Excellent' | 'Very Good' | 'Good' | 'Average' | 'Poor' | 'Not Rated';
  votes: number;
}

export interface ColumnMappingInfo {
  original: string;
  normalized: string;
  matched: boolean;
}

export interface CleaningSummary {
  rawRowCount: number;
  cleanedRowCount: number;
  duplicatesRemoved: number;
  missingNamesFixed: number;
  missingCuisinesFilled: number;
  whitespaceTrimmed: number;
  citiesNormalized: number;
  yesNoNormalized: number;
  invalidRatingsHandled: number;
  unratedSeparated: number;
  numericCoercions: number;
  qualityScoreBefore: number;
  qualityScoreAfter: number;
  actions: string[];
  cleanedAt: string;
}

export interface UploadHistoryItem {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  rowCount: number;
  cleanedRowCount: number;
  qualityScore: number;
  source: 'sample' | 'upload';
  uploadedAt: string;
  status: 'Active' | 'Archived';
}

export interface DatasetInfo {
  fileName: string;
  fileSizeBytes: number;
  source: 'sample' | 'upload';
  status: 'Ready (Cleaned)' | 'Uploaded (Needs Cleaning)' | 'Empty';
  isCleaned: boolean;
  rawRowCount: number;
  activeRowCount: number;
  columnCount: number;
  columns: {
    name: string;
    internalName: string;
    nonNullCount: number;
    missingCount: number;
    sampleValue: string;
  }[];
  missingValuesTotal: number;
  duplicateRowsCount: number;
  dataQualityScore: number;
  cleaningSummary: CleaningSummary | null;
  uploadHistory: UploadHistoryItem[];
  lastUpdated: string;
}

export interface DashboardFilters {
  country?: string;
  city?: string;
  minRating?: number;
  maxRating?: number;
  priceRange?: number;
  cuisine?: string;
  onlineDelivery?: 'All' | 'Yes' | 'No';
  tableBooking?: 'All' | 'Yes' | 'No';
}

export interface DashboardSummary {
  kpis: {
    totalRestaurants: number;
    averageRating: number;
    ratedCount: number;
    unratedCount: number;
    totalCities: number;
    totalCountries: number;
    totalCuisines: number;
    averageCostForTwo: number;
    primaryCurrency: string;
    hasMultipleCurrencies: boolean;
    totalVotes: number;
    onlineDeliveryPct: number;
    tableBookingPct: number;
  };
  filterOptions: {
    countries: string[];
    cities: string[];
    cuisines: string[];
    priceRanges: number[];
  };
  charts: {
    restaurantsByCity: { city: string; count: number; avgRating: number }[];
    ratingDistribution: { category: string; count: number; percentage: number; avgVotes: number }[];
    topCuisines: { cuisine: string; count: number; avgRating: number }[];
    costDistribution: { bucket: string; count: number }[];
    onlineDelivery: { name: string; value: number; percentage: number }[];
    tableBooking: { name: string; value: number; percentage: number }[];
    votesByRatingCategory: { category: string; totalVotes: number; avgVotes: number }[];
  };
  topRatedRestaurants: RestaurantRecord[];
  insights: string[];
}

export interface CityMetric {
  city: string;
  country: string;
  restaurantCount: number;
  avgRating: number;
  ratedCount: number;
  avgCost: number;
  primaryCurrency: string;
  totalVotes: number;
  onlineDeliveryCount: number;
  onlineDeliveryPct: number;
  tableBookingCount: number;
  tableBookingPct: number;
}

export interface CuisineMetric {
  cuisine: string;
  restaurantCount: number;
  sharePct: number;
  avgRating: number;
  avgCost: number;
  totalVotes: number;
  topCity: string;
  onlineDeliveryPct: number;
}

export interface RatingAnalyticsData {
  averageRating: number;
  ratedCount: number;
  unratedCount: number;
  categories: {
    category: string;
    count: number;
    percentage: number;
    avgVotes: number;
    color: string;
  }[];
  topRatedRestaurants: RestaurantRecord[];
  lowestRatedRestaurants: RestaurantRecord[];
  topCitiesByRating: { city: string; avgRating: number; restaurantCount: number }[];
  topCuisinesByRating: { cuisine: string; avgRating: number; restaurantCount: number }[];
}

export interface CostAnalyticsData {
  currencies: { currency: string; count: number }[];
  selectedCurrency: string;
  hasMultipleCurrencies: boolean;
  stats: {
    count: number;
    avgCost: number;
    minCost: number;
    maxCost: number;
    medianCost: number;
  };
  priceRangeDistribution: { priceRange: number; label: string; count: number; avgRating: number }[];
  costByCity: { city: string; avgCost: number; count: number; currency: string }[];
  costByCuisine: { cuisine: string; avgCost: number; count: number }[];
  costVsRating: {
    restaurantName: string;
    city: string;
    cost: number;
    rating: number;
    priceRange: number;
    votes: number;
  }[];
}

export interface HiveQueryResult {
  query: string;
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  executionTimeMs: number;
  mode: 'DEMO' | 'BIG_DATA';
  modeLabel: 'SIMULATED QUERY – DEMO MODE' | 'ACTUAL HIVE QUERY – BIG DATA MODE';
  executedAt: string;
  engineNotes?: string;
}

export interface QueryHistoryItem {
  id: string;
  query: string;
  rowCount: number;
  executionTimeMs: number;
  mode: 'DEMO' | 'BIG_DATA';
  status: 'Success' | 'Error';
  errorMessage?: string;
  executedAt: string;
}

export interface HadoopConfig {
  hdfsHost: string;
  hdfsPort: number;
  webHdfsPort: number;
  hiveHost: string;
  hivePort: number;
  hiveDatabase: string;
  hiveTable: string;
  hdfsDirectory: string;
}

export interface HadoopStatus {
  mode: 'DEMO' | 'BIG_DATA';
  hadoopConnected: boolean;
  hdfsConnected: boolean;
  hiveConnected: boolean;
  message: string;
  config: HadoopConfig;
  lastChecked: string;
  hdfsPath: string;
  hiveTableFull: string;
  lastUploadAt: string | null;
}
