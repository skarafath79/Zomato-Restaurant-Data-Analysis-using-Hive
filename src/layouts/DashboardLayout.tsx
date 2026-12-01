import { useState, type FormEvent, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Store,
  Building2,
  Utensils,
  Star,
  Wallet,
  TerminalSquare,
  Database,
  FileBarChart2,
  Server,
  BookOpen,
  Search,
  RefreshCw,
  Menu,
  X,
} from 'lucide-react';
import type { DatasetInfo, HadoopStatus, NavPage } from '../types/zomato';

interface DashboardLayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  datasetInfo: DatasetInfo | null;
  hadoopStatus: HadoopStatus | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  onGlobalSearch: (term: string) => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: NavPage; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview Dashboard', icon: LayoutDashboard },
  { id: 'explorer', label: 'Restaurant Explorer', icon: Store },
  { id: 'cities', label: 'City Analytics', icon: Building2 },
  { id: 'cuisines', label: 'Cuisine Analytics', icon: Utensils },
  { id: 'ratings', label: 'Rating Analytics', icon: Star },
  { id: 'cost', label: 'Cost Analytics', icon: Wallet },
  { id: 'hive', label: 'Hive Query Explorer', icon: TerminalSquare },
  { id: 'dataset', label: 'Dataset Management', icon: Database },
  { id: 'reports', label: 'Reports & Export', icon: FileBarChart2 },
  { id: 'architecture', label: 'Big Data Architecture', icon: Server },
  { id: 'about', label: 'Project Information', icon: BookOpen },
];

export function DashboardLayout({
  activePage,
  onNavigate,
  datasetInfo,
  hadoopStatus,
  isRefreshing,
  onRefresh,
  onGlobalSearch,
  children,
}: DashboardLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onGlobalSearch(searchInput.trim());
  };

  const isBigData = hadoopStatus?.mode === 'BIG_DATA';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Dark Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0B1120] text-slate-100 border-r border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-md bg-[#E23744] flex items-center justify-center font-display font-bold text-white text-sm shrink-0">
                Z
              </div>
              <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
                Zomato Analytics
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 leading-tight">
              Big Data Restaurant Intelligence Platform
            </p>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left whitespace-nowrap ${
                  active
                    ? 'bg-[#E23744] text-white'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-slate-800 text-xs text-slate-400 space-y-1">
          <div className="font-medium text-slate-200">Apache Hadoop & Hive</div>
          <div className="tabular-nums">
            {datasetInfo ? `${datasetInfo.activeRowCount.toLocaleString()} active records` : 'Loading dataset...'}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <form onSubmit={handleSearchSubmit} className="relative max-w-sm w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search restaurants, cities, cuisines..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E23744]/25 focus:border-[#E23744]"
                aria-label="Search restaurants"
              />
            </form>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            {/* Dataset & Processing Status as crisp unboxed metadata */}
            <div className="hidden xl:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
              <span className="font-medium text-slate-900 truncate max-w-[180px]" title={datasetInfo?.fileName}>
                {datasetInfo?.fileName || 'Loading...'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="tabular-nums">
                {datasetInfo ? `${datasetInfo.activeRowCount.toLocaleString()} rows` : '--'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className={datasetInfo?.isCleaned ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                {datasetInfo ? (datasetInfo.isCleaned ? 'Processed & Cleaned' : 'Needs Cleaning') : 'Checking'}
              </span>
            </div>

            {/* Mode Indicator */}
            <button
              onClick={() => onNavigate('architecture')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                isBigData
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
              title="Click to inspect Hadoop & Hive connection settings"
            >
              <span>{isBigData ? 'BIG DATA MODE · HIVE' : 'DEMO MODE · LOCAL'}</span>
            </button>

            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
