import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { FilterProvider } from '@/context/FilterContext';
import { Agro3DExplorerPage } from '@/pages/Agro3DExplorerPage';
import { CropClassificationPage } from '@/pages/CropClassificationPage';
import { DataSourcesPage } from '@/pages/DataSourcesPage';
import { FieldDetailPage } from '@/pages/FieldDetailPage';
import { GrowthMonitoringPage } from '@/pages/GrowthMonitoringPage';
import { IrrigationAdvisoryPage } from '@/pages/IrrigationAdvisoryPage';
import { LandingPage } from '@/pages/LandingPage';
import { ModelPerformancePage } from '@/pages/ModelPerformancePage';
import { MoistureStressPage } from '@/pages/MoistureStressPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { SatelliteExplorerPage } from '@/pages/SatelliteExplorerPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { WaterDeficitPage } from '@/pages/WaterDeficitPage';

export function App() {
  return (
    <FilterProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/app" element={<AppShell />}>
            <Route index element={<Navigate to="/app/overview" replace />} />
            <Route path="overview" element={<OverviewPage />} />
            <Route path="3d-model" element={<Agro3DExplorerPage />} />
            <Route path="explorer" element={<SatelliteExplorerPage />} />
            <Route path="classification" element={<CropClassificationPage />} />
            <Route path="phenology" element={<GrowthMonitoringPage />} />
            <Route path="stress" element={<MoistureStressPage />} />
            <Route path="water-deficit" element={<WaterDeficitPage />} />
            <Route path="advisory" element={<IrrigationAdvisoryPage />} />
            <Route path="models" element={<ModelPerformancePage />} />
            <Route path="data-sources" element={<DataSourcesPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="fields/:fieldId" element={<FieldDetailPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </FilterProvider>
  );
}

export default App;
