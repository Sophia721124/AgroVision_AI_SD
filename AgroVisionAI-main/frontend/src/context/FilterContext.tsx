import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { agroApi, type FilterParams } from '@/lib/api';
import type { MetaResponse } from '@/types/agro';

interface FilterContextValue {
  filters: FilterParams;
  meta: MetaResponse | null;
  refreshNonce: number;
  isRefreshing: boolean;
  updateFilter: <K extends keyof FilterParams>(key: K, value: FilterParams[K]) => void;
  setSeasonWithDates: (season: string) => void;
  triggerRefresh: () => Promise<void>;
}

const SEASON_DEFAULT_DATES: Record<string, { start: string; end: string }> = {
  'Rabi 2025-26': { start: '2025-11-01', end: '2026-03-10' },
  'Kharif 2025': { start: '2025-06-15', end: '2025-10-25' },
  'Boro 2025-26': { start: '2025-12-05', end: '2026-04-15' },
};

const DEFAULT_FILTERS: FilterParams = {
  regionId: 'bardhaman_dvc',
  season: 'Rabi 2025-26',
  cropFilter: 'All Crops',
  dateStart: '2025-11-01',
  dateEnd: '2026-03-10',
  satelliteSource: 'Multi-Source Fusion (Sentinel-2 + Sentinel-1 SAR + CHIRPS + ERA5-Land)',
  modelType: 'random_forest',
  stressSensitivity: 1.0,
  kcAdjustment: 1.0,
  preferLiveSatellite: false,
};

const FilterContext = createContext<FilterContextValue | undefined>(undefined);

export const FilterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [filters, setFilters] = useState<FilterParams>(DEFAULT_FILTERS);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    agroApi
      .getMeta()
      .then(setMeta)
      .catch(() => {
        // Fallback metadata handled gracefully if backend temporarily unavailable
      });
  }, []);

  const updateFilter = useCallback(<K extends keyof FilterParams>(key: K, value: FilterParams[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setSeasonWithDates = useCallback((season: string) => {
    const dates = SEASON_DEFAULT_DATES[season] || { start: '2025-11-01', end: '2026-03-10' };
    setFilters((prev) => ({
      ...prev,
      season,
      dateStart: dates.start,
      dateEnd: dates.end,
    }));
  }, []);

  const triggerRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await agroApi.runAnalysis(filters);
      setRefreshNonce((n) => n + 1);
    } finally {
      setIsRefreshing(false);
    }
  }, [filters]);

  return (
    <FilterContext.Provider
      value={{
        filters,
        meta,
        refreshNonce,
        isRefreshing,
        updateFilter,
        setSeasonWithDates,
        triggerRefresh,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
};

export function useFilters(): FilterContextValue {
  const ctx = useContext(FilterContext);
  if (!ctx) {
    throw new Error('useFilters must be used inside FilterProvider');
  }
  return ctx;
}
