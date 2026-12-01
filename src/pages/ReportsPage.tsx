import { useEffect, useState } from 'react';
import { Download, FileText, FileJson, Table2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { api, triggerFileDownload } from '../services/api';
import type {
  CityMetric,
  CostAnalyticsData,
  CuisineMetric,
  DashboardSummary,
  DatasetInfo,
  QueryHistoryItem,
  RatingAnalyticsData,
} from '../types/zomato';

interface ReportsPageProps {
  refreshTick: number;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ReportsPage({ refreshTick, onNotify }: ReportsPageProps) {
  const [report, setReport] = useState<{
    projectTitle: string;
    generatedAt: string;
    dataset: DatasetInfo;
    summary: DashboardSummary;
    cities: CityMetric[];
    cuisines: CuisineMetric[];
    ratings: RatingAnalyticsData;
    cost: CostAnalyticsData;
    queryHistory: QueryHistoryItem[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getFullReportData()
      .then((res) => setReport(res))
      .catch((err) => {
        onNotify('error', err instanceof Error ? err.message : 'Failed to compile report.');
      })
      .finally(() => setLoading(false));
  }, [refreshTick]);

  const handleGeneratePdf = () => {
    if (!report) return;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });

    doc.setFontSize(18);
    doc.text(report.projectTitle, 40, 48);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(
      `Generated: ${new Date(report.generatedAt).toLocaleString()} | Dataset: ${report.dataset.fileName}`,
      40,
      66
    );

    doc.setTextColor(20);
    doc.setFontSize(13);
    doc.text('1. Executive Dataset Summary', 40, 96);

    autoTable(doc, {
      startY: 104,
      head: [['Metric', 'Value']],
      body: [
        ['Total Restaurants', report.summary.kpis.totalRestaurants.toLocaleString()],
        ['Average Rating (Rated)', `${report.summary.kpis.averageRating.toFixed(2)} / 5.0`],
        ['Total Cities', report.summary.kpis.totalCities.toLocaleString()],
        ['Total Countries', report.summary.kpis.totalCountries.toLocaleString()],
        ['Unique Cuisines', report.summary.kpis.totalCuisines.toLocaleString()],
        [
          `Average Cost for Two (${report.summary.kpis.primaryCurrency})`,
          report.summary.kpis.averageCostForTwo.toLocaleString(),
        ],
        ['Online Delivery Availability', `${report.summary.kpis.onlineDeliveryPct}%`],
        ['Table Booking Availability', `${report.summary.kpis.tableBookingPct}%`],
        ['Data Quality Score', `${report.dataset.dataQualityScore}%`],
      ],
      theme: 'grid',
      headStyles: { fillColor: [226, 55, 68] },
    });

    const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 320;
    doc.setFontSize(13);
    doc.text('2. Key Analytical Insights', 40, afterSummaryY + 26);
    doc.setFontSize(9.5);
    let y = afterSummaryY + 44;
    report.summary.insights.forEach((ins, idx) => {
      const lines = doc.splitTextToSize(`${idx + 1}. ${ins}`, 510);
      doc.text(lines, 40, y);
      y += lines.length * 13 + 4;
    });

    doc.addPage();
    doc.setFontSize(13);
    doc.text('3. Top Cities Analysis', 40, 48);
    autoTable(doc, {
      startY: 58,
      head: [['City', 'Country', 'Restaurants', 'Avg Rating', 'Avg Cost', 'Delivery %']],
      body: report.cities.slice(0, 15).map((c) => [
        c.city,
        c.country,
        c.restaurantCount,
        c.avgRating.toFixed(2),
        c.avgCost.toLocaleString(),
        `${c.onlineDeliveryPct}%`,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42] },
    });

    const afterCitiesY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 360;
    doc.setFontSize(13);
    doc.text('4. Top Cuisines Analysis', 40, afterCitiesY + 26);
    autoTable(doc, {
      startY: afterCitiesY + 36,
      head: [['Cuisine', 'Restaurants', 'Share %', 'Avg Rating', 'Avg Cost', 'Top City']],
      body: report.cuisines.slice(0, 15).map((c) => [
        c.cuisine,
        c.restaurantCount,
        `${c.sharePct}%`,
        c.avgRating.toFixed(2),
        c.avgCost.toLocaleString(),
        c.topCity,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42] },
    });

    doc.save('zomato_big_data_analysis_report.pdf');
    onNotify('success', 'Downloaded PDF analytical project report.');
  };

  if (loading || !report) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Reports & Export</h1>
          <p className="text-sm text-slate-600 mt-1">
            Generate academic & executive reports in PDF, JSON, and CSV formats from the active dataset.
          </p>
        </div>
        <button
          onClick={handleGeneratePdf}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E23744] text-white rounded-lg hover:bg-[#c82834] whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4" />
          <span>Download Project PDF Report</span>
        </button>
      </div>

      {/* Export Action Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          onClick={() =>
            triggerFileDownload(api.downloadUrl('/api/dataset/download-cleaned'), 'zomato_cleaned.csv')
          }
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-400 transition-colors flex items-start gap-3"
        >
          <Download className="w-5 h-5 text-[#E23744] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-slate-900">Cleaned Restaurant Dataset (CSV)</div>
            <div className="text-xs text-slate-500 mt-1">
              {report.dataset.activeRowCount.toLocaleString()} normalized restaurant records
            </div>
          </div>
        </button>

        <button
          onClick={() =>
            triggerFileDownload(api.downloadUrl('/api/reports/export?format=csv&type=cities'), 'zomato_city_analytics.csv')
          }
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-400 transition-colors flex items-start gap-3"
        >
          <Table2 className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-slate-900">City Analytics Summary (CSV)</div>
            <div className="text-xs text-slate-500 mt-1">
              City-wise counts, average ratings, costs, delivery & booking rates
            </div>
          </div>
        </button>

        <button
          onClick={() =>
            triggerFileDownload(api.downloadUrl('/api/reports/export?format=csv&type=cuisines'), 'zomato_cuisine_analytics.csv')
          }
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-400 transition-colors flex items-start gap-3"
        >
          <Table2 className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-slate-900">Cuisine Analytics Breakdown (CSV)</div>
            <div className="text-xs text-slate-500 mt-1">
              Exploded cuisine metrics, share percentages, and average prices
            </div>
          </div>
        </button>

        <button
          onClick={() =>
            triggerFileDownload(api.downloadUrl('/api/reports/export?format=csv&type=history'), 'zomato_query_history.csv')
          }
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-400 transition-colors flex items-start gap-3"
        >
          <Table2 className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-slate-900">HiveQL Query History (CSV)</div>
            <div className="text-xs text-slate-500 mt-1">
              {report.queryHistory.length} recent query execution logs & timings
            </div>
          </div>
        </button>

        <button
          onClick={() =>
            triggerFileDownload(api.downloadUrl('/api/reports/export?format=json&download=true'), 'zomato_analytics_report.json')
          }
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-400 transition-colors flex items-start gap-3"
        >
          <FileJson className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-slate-900">Full Dashboard & Report Payload (JSON)</div>
            <div className="text-xs text-slate-500 mt-1">
              Complete structured analytics payload for external integration
            </div>
          </div>
        </button>

        <button
          onClick={handleGeneratePdf}
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-400 transition-colors flex items-start gap-3"
        >
          <FileText className="w-5 h-5 text-[#E23744] shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-slate-900">Project Analysis Report (PDF)</div>
            <div className="text-xs text-slate-500 mt-1">
              Formatted multi-page report ready for academic submission
            </div>
          </div>
        </button>
      </div>

      {/* Report Document Preview */}
      <article className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
        <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#E23744]">Analytical Summary Preview</div>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">{report.projectTitle}</h2>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {report.dataset.fileName} · {new Date(report.generatedAt).toLocaleDateString()}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-500">Total Restaurants</span>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {report.summary.kpis.totalRestaurants.toLocaleString()}
            </div>
          </div>
          <div>
            <span className="text-slate-500">Average Rating</span>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {report.summary.kpis.averageRating.toFixed(2)} / 5.0
            </div>
          </div>
          <div>
            <span className="text-slate-500">Cities / Countries</span>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {report.summary.kpis.totalCities} / {report.summary.kpis.totalCountries}
            </div>
          </div>
          <div>
            <span className="text-slate-500">Data Quality Score</span>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700">
              {report.dataset.dataQualityScore}%
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-3">Key Insights</h3>
            <ul className="space-y-2 text-xs text-slate-700">
              {report.summary.insights.map((ins, i) => (
                <li key={i} className="leading-relaxed">
                  <span className="font-mono font-semibold text-[#E23744] mr-1.5">{i + 1}.</span>
                  {ins}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-3">Top 5 Rated Restaurants</h3>
            <div className="space-y-2 text-xs">
              {report.ratings.topRatedRestaurants.slice(0, 5).map((r) => (
                <div key={r.restaurant_id} className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="font-medium text-slate-800">
                    {r.restaurant_name} ({r.city})
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {r.aggregate_rating.toFixed(1)} · {r.votes.toLocaleString()} votes
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
