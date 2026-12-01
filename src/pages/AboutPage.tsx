export function AboutPage() {
  return (
    <div className="space-y-6 max-w-5xl">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="text-xs font-semibold text-[#E23744]">B.Tech Computer Science · Big Data Academic Mini Project</div>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">
          Zomato Restaurant Data Analysis using Apache Hive
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          Subject: Big Data Analytics · Project Type: End-to-End Full-Stack Academic Mini Project
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">01. Project Abstract</h2>
        <p className="text-sm text-slate-700 leading-relaxed">
          This project analyzes restaurant datasets inspired by Zomato using Big Data technologies. The system processes restaurant information such as location, cuisine, ratings, pricing, online delivery, table booking, and votes. Apache Hadoop HDFS is used for distributed data storage and Apache Hive is used for structured querying and analytical processing. Interactive dashboards help visualize patterns, compare cities, identify popular cuisines, analyze ratings, and understand restaurant pricing. The system also provides dataset upload, data cleaning, HiveQL query exploration, and analytical reports.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">02. Problem Statement</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Modern food discovery platforms generate massive volumes of semi-structured restaurant metadata across cities, currencies, and multi-valued cuisine tags. Traditional single-node spreadsheets struggle with large CSV ingestion, messy data anomalies (duplicates, missing names, unrated zeros, mixed currencies), and fast ad-hoc multi-dimensional aggregations. A scalable Hive-backed analytical workflow is needed to ingest, normalize, store, query, and visualize restaurant intelligence cleanly.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">03. Project Objectives</h2>
          <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
            <li>Analyze restaurant distribution across global countries and urban cities.</li>
            <li>Explode comma-separated cuisine fields to evaluate individual cuisine popularity.</li>
            <li>Measure customer ratings, votes, price tiers, and cost-versus-rating trends.</li>
            <li>Compare online delivery and table booking adoption across cities.</li>
            <li>Provide dual-mode execution: seamless Demo Mode + live Hadoop HDFS & Hive Mode.</li>
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">04. Existing System vs Proposed System</h2>
          <div className="space-y-3 text-sm text-slate-700">
            <div>
              <span className="font-semibold text-slate-900">Existing System: </span>
              Manual spreadsheet filtering or static Jupyter notebooks lacking interactive cross-filtering, persistent dataset cleaning, or unified HiveQL exploration.
            </div>
            <div>
              <span className="font-semibold text-slate-900">Proposed System: </span>
              A full-stack Big Data analytics web platform pairing automated CSV data cleaning, schema-on-read Hive external tables, an interactive HiveQL query explorer, and dynamic multi-view Recharts visualizations.
            </div>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">05. Technologies Used</h2>
          <div className="grid grid-cols-2 gap-3 text-xs text-slate-700">
            <div>
              <div className="font-semibold text-slate-900">Frontend Layer</div>
              <p className="mt-1">React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons, jsPDF</p>
            </div>
            <div>
              <div className="font-semibold text-slate-900">Backend & Processing</div>
              <p className="mt-1">Python Flask + Pandas (local Windows setup) & Express/TypeScript runtime bridge</p>
            </div>
            <div>
              <div className="font-semibold text-slate-900">Big Data Storage</div>
              <p className="mt-1">Apache Hadoop 3.x, HDFS Distributed File System, WebHDFS</p>
            </div>
            <div>
              <div className="font-semibold text-slate-900">Query Engine</div>
              <p className="mt-1">Apache Hive, HiveQL, OpenCSVSerde, LATERAL VIEW explode()</p>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">06. Functional & Non-Functional Requirements</h2>
          <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
            <li><span className="font-medium text-slate-900">Functional:</span> CSV upload & auto-mapping, before/after data cleaning, multi-filter dashboards, restaurant search/pagination, HiveQL query execution, CSV/JSON/PDF report export.</li>
            <li><span className="font-medium text-slate-900">Non-Functional:</span> Sub-second local query simulation, honest Demo vs Big Data mode transparency, responsive 1440px-ready UI, tabular numeric precision, and graceful error handling.</li>
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">07. Core Modules & Future Scope</h2>
          <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
            <li><span className="font-medium text-slate-900">Modules:</span> Overview Dashboard, Explorer, City Analytics, Cuisine Analytics, Rating Analytics, Cost Analytics, Hive Query Explorer, Dataset Cleaning, Reports, Hadoop/HDFS Setup.</li>
            <li><span className="font-medium text-slate-900">Future Scope:</span> Apache Spark SQL acceleration, Parquet columnar partitioning by country/city, real-time Kafka review streaming, and geospatial heatmaps.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
