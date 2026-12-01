import { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from './layouts/DashboardLayout';
import { OverviewPage } from './pages/OverviewPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { CityAnalyticsPage } from './pages/CityAnalyticsPage';
import { CuisineAnalyticsPage } from './pages/CuisineAnalyticsPage';
import { RatingAnalyticsPage } from './pages/RatingAnalyticsPage';
import { CostAnalyticsPage } from './pages/CostAnalyticsPage';
import { HiveQueryPage } from './pages/HiveQueryPage';
import { DatasetPage } from './pages/DatasetPage';
import { ReportsPage } from './pages/ReportsPage';
import { ArchitecturePage } from './pages/ArchitecturePage';
import { AboutPage } from './pages/AboutPage';
import { RestaurantModal } from './components/RestaurantModal';
import { ToastContainer, type ToastItem } from './components/Toast';
import { api } from './services/api';
import type { DatasetInfo, HadoopStatus, NavPage, RestaurantRecord } from './types/zomato';

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [datasetInfo, setDatasetInfo] = useState<DatasetInfo | null>(null);
  const [hadoopStatus, setHadoopStatus] = useState<HadoopStatus | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantRecord | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadSystemState = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [ds, hive] = await Promise.all([api.getDatasetInfo(), api.getHiveStatus()]);
      setDatasetInfo(ds);
      setHadoopStatus(hive);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to reach analytics backend.');
    } finally {
      setIsRefreshing(false);
    }
  }, [notify]);

  useEffect(() => {
    loadSystemState();
  }, [loadSystemState]);

  const handleRefresh = async () => {
    await loadSystemState();
    setRefreshTick((t) => t + 1);
    notify('info', 'Analytics state refreshed.');
  };

  const handleDatasetChanged = async () => {
    await loadSystemState();
    setRefreshTick((t) => t + 1);
  };

  const handleGlobalSearch = (term: string) => {
    setGlobalSearchTerm(term);
    setActivePage('explorer');
  };

  return (
    <>
      <DashboardLayout
        activePage={activePage}
        onNavigate={setActivePage}
        datasetInfo={datasetInfo}
        hadoopStatus={hadoopStatus}
        isRefreshing={isRefreshing}
        onRefresh={handleRefresh}
        onGlobalSearch={handleGlobalSearch}
      >
        {activePage === 'overview' && (
          <OverviewPage
            refreshTick={refreshTick}
            onSelectRestaurant={setSelectedRestaurant}
            onNotify={notify}
          />
        )}
        {activePage === 'explorer' && (
          <ExplorerPage
            initialSearch={globalSearchTerm}
            refreshTick={refreshTick}
            onSelectRestaurant={setSelectedRestaurant}
            onNotify={notify}
          />
        )}
        {activePage === 'cities' && (
          <CityAnalyticsPage refreshTick={refreshTick} onNotify={notify} />
        )}
        {activePage === 'cuisines' && (
          <CuisineAnalyticsPage refreshTick={refreshTick} onNotify={notify} />
        )}
        {activePage === 'ratings' && (
          <RatingAnalyticsPage
            refreshTick={refreshTick}
            onSelectRestaurant={setSelectedRestaurant}
            onNotify={notify}
          />
        )}
        {activePage === 'cost' && (
          <CostAnalyticsPage refreshTick={refreshTick} onNotify={notify} />
        )}
        {activePage === 'hive' && (
          <HiveQueryPage hadoopStatus={hadoopStatus} onNotify={notify} />
        )}
        {activePage === 'dataset' && (
          <DatasetPage
            refreshTick={refreshTick}
            onDatasetChanged={handleDatasetChanged}
            onNotify={notify}
          />
        )}
        {activePage === 'reports' && (
          <ReportsPage refreshTick={refreshTick} onNotify={notify} />
        )}
        {activePage === 'architecture' && (
          <ArchitecturePage
            datasetInfo={datasetInfo}
            hadoopStatus={hadoopStatus}
            onStatusChanged={setHadoopStatus}
            onNotify={notify}
          />
        )}
        {activePage === 'about' && <AboutPage />}
      </DashboardLayout>

      <RestaurantModal
        restaurant={selectedRestaurant}
        onClose={() => setSelectedRestaurant(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
