# Zomato Restaurant Data Analysis using Apache Hive

**Big Data Restaurant Intelligence Platform** — B.Tech Computer Science Big Data Subject Project.

An end-to-end Big Data analytics web platform that ingests, validates, cleans, stores, queries, and visualizes Zomato restaurant datasets across cities, countries, cuisines, ratings, pricing tiers, online delivery, and table booking metrics.

---

## 1. Architecture & Dual-Mode Operation

The platform supports two transparent execution modes:

1. **DEMO MODE (Default, Zero-Hadoop Setup)**:
   - Runs immediately out-of-the-box with no Hadoop cluster required.
   - Loads `data/sample_restaurants.csv` (616 varied restaurant records across 20 cities and 7 countries) automatically on startup.
   - Executes real data cleaning, dynamic multi-filter analytics, and simulated HiveQL queries labeled **`SIMULATED QUERY – DEMO MODE`**.
2. **BIG DATA MODE (Apache Hadoop + HDFS + Apache Hive)**:
   - Connects to a configured HDFS NameNode (`hdfs://localhost:9000` / WebHDFS `9870`) and HiveServer2 (`localhost:10000`).
   - Uploads cleaned CSV datasets directly to HDFS, creates the `zomato_analytics.zomato_restaurants` external table, and executes live HiveQL queries labeled **`ACTUAL HIVE QUERY – BIG DATA MODE`**.

---

## 2. Project Structure

```text
zomato-big-data-analysis/
├── src/                        # React + TypeScript + Vite + Tailwind + Recharts Frontend
│   ├── components/             # KpiCard, RestaurantModal, ToastContainer
│   ├── layouts/                # DashboardLayout (Dark Navy Sidebar + Topbar)
│   ├── pages/                  # All 11 Analytics & Big Data Modules
│   ├── services/               # Typed REST API client & CSV download helpers
│   ├── types/                  # Domain TypeScript interfaces
│   ├── App.tsx
│   └── main.tsx
├── server/                     # Integrated Node/Express Full-Stack Engine (Port 3000)
│   ├── dataService.ts          # CSV ingestion, normalization, data cleaning, persistence
│   ├── analyticsService.ts     # Dynamic KPIs, city/cuisine/rating/cost analytics
│   ├── hiveEngine.ts           # HiveQL query parser, simulator & query history
│   └── hadoopService.ts        # Configurable HDFS/Hive probe & WebHDFS upload
├── backend/                    # Standalone Python Flask + Pandas Backend (Port 5000)
│   ├── app.py
│   ├── routes/api.py
│   ├── services/data_cleaning.py
│   ├── analytics/engine.py
│   ├── hive/query_engine.py
│   ├── hadoop/hdfs_client.py
│   └── requirements.txt
├── data/
│   └── sample_restaurants.csv  # 616-record realistic sample Zomato dataset
├── hadoop/
│   ├── hive_schema.sql         # External table DDL, exploded view & 10 HiveQL queries
│   ├── setup_hdfs.sh           # HDFS directory creation & dataset upload script
│   └── setup_hive.sh           # Beeline Hive schema initialization script
├── server.ts                   # Full-stack Express + Vite entry point (Port 3000)
└── README.md
```

---

## 3. Running on Windows using VS Code

### Option A: One-Command Full-Stack Run (Node/Express + React on Port 3000)

**Prerequisites:** Node.js 20+ installed, VS Code open in project folder.

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in your browser. The sample dataset loads automatically in Demo Mode.

---

### Option B: Python Flask Backend + React Frontend

#### Step 1: Start Python Flask Backend (Terminal 1 in VS Code)

**Prerequisites:** Python 3.10+ installed.

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Flask API starts on **http://localhost:5000**.

#### Step 2: Start React Frontend pointed at Flask (Terminal 2 in VS Code)

Set `VITE_API_URL=http://localhost:5000` in `.env` (or PowerShell):

```powershell
$env:VITE_API_URL="http://localhost:5000"
npx vite --port=3000
```

Open **http://localhost:3000**.

---

## 4. Enabling Big Data Mode (Apache Hadoop & Apache Hive)

1. Start Hadoop HDFS (`start-dfs.sh`) and YARN (`start-yarn.sh`).
2. Start Hive Metastore and HiveServer2 (`hive --service hiveserver2`).
3. Upload the dataset & initialize Hive tables:

```bash
bash hadoop/setup_hdfs.sh data/sample_restaurants.csv
bash hadoop/setup_hive.sh
```

4. In the web UI, open **Big Data Architecture**, verify your HDFS NameNode (`localhost:9000`), WebHDFS (`9870`), and HiveServer2 (`localhost:10000`) settings, and click **Test Hadoop & Hive Connection**.

---

## 5. Module Testing Checklist

- **Overview Dashboard**: Change Country, City, Cuisine, Price Range, Rating Range, Online Delivery, and Table Booking filters; verify KPIs, all 8 visualizations, and Dynamic Key Insights update immediately.
- **Restaurant Explorer**: Search by name/locality, sort columns, change page size (`10/25/50/100`), click a row to open the Restaurant Details modal, and export filtered CSV.
- **City & Cuisine Analytics**: Inspect top cities/cuisines and use the multi-select comparison matrices.
- **Rating & Cost Analytics**: Click rating categories (`Excellent`, `Very Good`, etc.) to inspect matching venues; switch currency in Cost Analytics to verify multi-currency isolation.
- **Hive Query Explorer**: Click each of the 10 predefined HiveQL queries, run custom `SELECT ... WHERE ... GROUP BY` queries, verify execution time & history, and export query results to CSV.
- **Dataset Management**: Upload any Zomato CSV (e.g. Kaggle Zomato dataset), inspect auto-detected column mappings, click **Clean & Process Dataset**, compare before/after quality metrics, and download the cleaned CSV.
- **Reports & Export**: Generate and download the multi-page PDF Project Analysis Report, JSON payload, and CSV analytics extracts.

---

## 6. Troubleshooting

- **Port 3000 already in use**: Close any existing Node/Vite process (`taskkill /F /IM node.exe` on Windows) and re-run `npm run dev`.
- **Flask `ModuleNotFoundError`**: Ensure you activated the virtual environment (`venv\Scripts\activate`) before running `pip install -r requirements.txt`.
- **Hadoop shows Demo Mode**: Verify HDFS NameNode (`9000` / `9870`) and HiveServer2 (`10000`) are running and reachable from your machine; Demo Mode stays active automatically whenever a cluster is unreachable.
