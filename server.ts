import express from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { dataStore } from './server/dataService';
import {
  computeCityAnalytics,
  computeCostAnalytics,
  computeCuisineAnalytics,
  computeDashboardSummary,
  computeRatingAnalytics,
  filterRecords,
} from './server/analyticsService';
import { hiveSimulator } from './server/hiveEngine';
import { hadoopService } from './server/hadoopService';
import type { DashboardFilters, RestaurantRecord } from './src/types/zomato';

const PORT = 3000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.originalname.toLowerCase().endsWith('.csv') || file.mimetype === 'text/csv') {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files (.csv) are supported.'));
    }
  },
});

function parseFiltersFromQuery(q: express.Request['query']): DashboardFilters {
  return {
    country: typeof q.country === 'string' ? q.country : 'All',
    city: typeof q.city === 'string' ? q.city : 'All',
    minRating: typeof q.minRating === 'string' && q.minRating !== '' ? Number(q.minRating) : undefined,
    maxRating: typeof q.maxRating === 'string' && q.maxRating !== '' ? Number(q.maxRating) : undefined,
    priceRange: typeof q.priceRange === 'string' && q.priceRange !== '' ? Number(q.priceRange) : undefined,
    cuisine: typeof q.cuisine === 'string' ? q.cuisine : 'All',
    onlineDelivery:
      q.onlineDelivery === 'Yes' || q.onlineDelivery === 'No' ? q.onlineDelivery : 'All',
    tableBooking: q.tableBooking === 'Yes' || q.tableBooking === 'No' ? q.tableBooking : 'All',
  };
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '10mb' }));
  app.use((_req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

  // 1. Health & Status
  app.get('/api/health', async (_req, res) => {
    const hadoop = await hadoopService.checkStatus();
    const info = dataStore.getDatasetInfo();
    res.json({
      status: 'ok',
      backend: 'Node Express + Vite Engine (Demo / Big Data Bridge)',
      mode: hadoop.mode,
      datasetFile: info.fileName,
      activeRecords: info.activeRowCount,
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Dataset Management
  app.get('/api/dataset/info', (_req, res) => {
    res.json(dataStore.getDatasetInfo());
  });

  app.post('/api/dataset/upload', (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'Invalid file upload' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No CSV file provided under field "file".' });
      }
      try {
        const csvText = req.file.buffer.toString('utf-8');
        const info = dataStore.loadUploadedCsv(csvText, req.file.originalname, req.file.size);
        return res.json({
          message: `Uploaded ${req.file.originalname} (${info.rawRowCount} rows). Review quality profile and run cleaning.`,
          dataset: info,
        });
      } catch (parseErr) {
        return res.status(400).json({
          error: parseErr instanceof Error ? parseErr.message : 'Failed to parse CSV file.',
        });
      }
    });
  });

  app.post('/api/dataset/load-sample', (_req, res) => {
    try {
      const info = dataStore.loadSampleDataset(true);
      res.json({
        message: `Loaded sample dataset (${info.activeRowCount} cleaned records).`,
        dataset: info,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load sample dataset.',
      });
    }
  });

  app.post('/api/dataset/clean', (_req, res) => {
    try {
      const info = dataStore.cleanDataset();
      res.json({
        message: 'Data cleaning and schema normalization completed.',
        dataset: info,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to clean dataset.',
      });
    }
  });

  app.get('/api/dataset/preview', (req, res) => {
    const mode = req.query.mode === 'original' ? 'original' : 'cleaned';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(5, Number(req.query.limit || 20)));
    res.json(dataStore.getPreview(mode, page, limit));
  });

  app.get('/api/dataset/download-cleaned', (_req, res) => {
    const csv = dataStore.getCleanedCsvString();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="zomato_cleaned.csv"');
    res.send(csv);
  });

  // 3. Dashboard Summary & Analytics
  app.get('/api/dashboard/summary', (req, res) => {
    const filters = parseFiltersFromQuery(req.query);
    const records = dataStore.getActiveRecords();
    res.json(computeDashboardSummary(records, filters));
  });

  app.get('/api/analytics/cities', (_req, res) => {
    const records = dataStore.getActiveRecords();
    res.json({ cities: computeCityAnalytics(records) });
  });

  app.get('/api/analytics/cuisines', (req, res) => {
    const city = typeof req.query.city === 'string' ? req.query.city : undefined;
    const records = dataStore.getActiveRecords();
    res.json(computeCuisineAnalytics(records, city));
  });

  app.get('/api/analytics/ratings', (_req, res) => {
    const records = dataStore.getActiveRecords();
    res.json(computeRatingAnalytics(records));
  });

  app.get('/api/analytics/cost', (req, res) => {
    const currency = typeof req.query.currency === 'string' ? req.query.currency : undefined;
    const minCost = typeof req.query.minCost === 'string' && req.query.minCost !== '' ? Number(req.query.minCost) : undefined;
    const maxCost = typeof req.query.maxCost === 'string' && req.query.maxCost !== '' ? Number(req.query.maxCost) : undefined;
    const priceRange = typeof req.query.priceRange === 'string' && req.query.priceRange !== '' ? Number(req.query.priceRange) : undefined;
    const records = dataStore.getActiveRecords();
    res.json(computeCostAnalytics(records, currency, minCost, maxCost, priceRange));
  });

  // 4. Restaurant Explorer
  app.get('/api/restaurants', (req, res) => {
    const filters = parseFiltersFromQuery(req.query);
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const ratingText = typeof req.query.ratingText === 'string' ? req.query.ratingText : '';
    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'aggregate_rating';
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(5, Number(req.query.limit || 25)));
    const exportCsv = req.query.format === 'csv';

    let filtered = filterRecords(dataStore.getActiveRecords(), filters);

    if (search) {
      filtered = filtered.filter(
        (r) =>
          r.restaurant_name.toLowerCase().includes(search) ||
          r.city.toLowerCase().includes(search) ||
          r.locality.toLowerCase().includes(search) ||
          r.cuisines.toLowerCase().includes(search)
      );
    }

    if (ratingText && ratingText !== 'All') {
      filtered = filtered.filter((r) => r.rating_text === ratingText);
    }

    const sortableFields: (keyof RestaurantRecord)[] = [
      'restaurant_id',
      'restaurant_name',
      'city',
      'country',
      'average_cost_for_two',
      'price_range',
      'aggregate_rating',
      'votes',
    ];
    const field = sortableFields.includes(sortBy as keyof RestaurantRecord)
      ? (sortBy as keyof RestaurantRecord)
      : 'aggregate_rating';

    filtered = [...filtered].sort((a, b) => {
      const va = a[field];
      const vb = b[field];
      if (typeof va === 'number' && typeof vb === 'number') {
        if (va !== vb) return (va - vb) * sortDir;
        return (b.votes - a.votes);
      }
      return String(va).localeCompare(String(vb)) * sortDir;
    });

    if (exportCsv) {
      const headers = [
        'restaurant_id',
        'restaurant_name',
        'city',
        'country',
        'cuisines',
        'aggregate_rating',
        'rating_text',
        'average_cost_for_two',
        'currency',
        'price_range',
        'has_online_delivery',
        'has_table_booking',
        'votes',
      ];
      const lines = [headers.join(',')];
      for (const r of filtered) {
        lines.push(headers.map((h) => escapeCsvCell(r[h as keyof RestaurantRecord])).join(','));
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="zomato_filtered_restaurants.csv"');
      return res.send(lines.join('\n'));
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    return res.json({
      items: filtered.slice(offset, offset + limit),
      total,
      page: safePage,
      limit,
      totalPages,
    });
  });

  app.get('/api/restaurants/:id', (req, res) => {
    const id = Number(req.params.id);
    const found = dataStore.getActiveRecords().find((r) => r.restaurant_id === id);
    if (!found) {
      return res.status(404).json({ error: `Restaurant ID ${req.params.id} not found.` });
    }
    return res.json(found);
  });

  // 5. Hive Query Explorer & History
  app.get('/api/hive/status', async (_req, res) => {
    const status = await hadoopService.checkStatus();
    res.json(status);
  });

  app.post('/api/hive/query', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query : '';
    if (!query.trim()) {
      return res.status(400).json({ error: 'SQL query string is required.' });
    }
    try {
      const records = dataStore.getActiveRecords();
      const result = hiveSimulator.executeSimulatedQuery(query, records);
      return res.json(result);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to execute HiveQL query.',
      });
    }
  });

  app.get('/api/query/history', (_req, res) => {
    res.json({ history: hiveSimulator.getHistory() });
  });

  app.post('/api/query/history/clear', (_req, res) => {
    hiveSimulator.clearHistory();
    res.json({ message: 'Query history cleared.', history: [] });
  });

  // 6. Hadoop / HDFS Integration
  app.post('/api/hadoop/connect', async (req, res) => {
    try {
      const status = await hadoopService.checkStatus(req.body || {});
      res.json(status);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to test Hadoop/Hive connection.',
      });
    }
  });

  app.post('/api/hadoop/upload', async (_req, res) => {
    try {
      const csv = dataStore.getCleanedCsvString();
      const result = await hadoopService.uploadToHdfs(csv);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'HDFS upload operation failed.',
      });
    }
  });

  // 7. Reports & Export
  app.get('/api/reports/export', (req, res) => {
    const format = typeof req.query.format === 'string' ? req.query.format : 'json';
    const type = typeof req.query.type === 'string' ? req.query.type : 'summary';
    const records = dataStore.getActiveRecords();

    if (format === 'csv' && type === 'cities') {
      const cities = computeCityAnalytics(records);
      const headers = [
        'city',
        'country',
        'restaurantCount',
        'avgRating',
        'avgCost',
        'primaryCurrency',
        'totalVotes',
        'onlineDeliveryPct',
        'tableBookingPct',
      ];
      const lines = [headers.join(',')];
      cities.forEach((c) => lines.push(headers.map((h) => escapeCsvCell(c[h as keyof typeof c])).join(',')));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="zomato_city_analytics.csv"');
      return res.send(lines.join('\n'));
    }

    if (format === 'csv' && type === 'cuisines') {
      const { cuisines } = computeCuisineAnalytics(records);
      const headers = [
        'cuisine',
        'restaurantCount',
        'sharePct',
        'avgRating',
        'avgCost',
        'totalVotes',
        'topCity',
        'onlineDeliveryPct',
      ];
      const lines = [headers.join(',')];
      cuisines.forEach((c) => lines.push(headers.map((h) => escapeCsvCell(c[h as keyof typeof c])).join(',')));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="zomato_cuisine_analytics.csv"');
      return res.send(lines.join('\n'));
    }

    if (format === 'csv' && type === 'history') {
      const history = hiveSimulator.getHistory();
      const headers = ['id', 'query', 'rowCount', 'executionTimeMs', 'mode', 'status', 'executedAt'];
      const lines = [headers.join(',')];
      history.forEach((h) => lines.push(headers.map((k) => escapeCsvCell(h[k as keyof typeof h])).join(',')));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="zomato_query_history.csv"');
      return res.send(lines.join('\n'));
    }

    const summary = computeDashboardSummary(records, {});
    const cities = computeCityAnalytics(records);
    const cuisines = computeCuisineAnalytics(records);
    const ratings = computeRatingAnalytics(records);
    const cost = computeCostAnalytics(records);
    const dataset = dataStore.getDatasetInfo();
    const queryHistory = hiveSimulator.getHistory();

    const fullReport = {
      projectTitle: 'Zomato Restaurant Data Analysis using Apache Hive',
      generatedAt: new Date().toISOString(),
      dataset,
      summary,
      cities: cities.slice(0, 20),
      cuisines: cuisines.cuisines.slice(0, 20),
      ratings,
      cost,
      queryHistory: queryHistory.slice(0, 25),
    };

    if (req.query.download === 'true') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="zomato_analytics_report.json"');
    }
    return res.json(fullReport);
  });

  // Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zomato Analytics server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
