import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AdvisoryCategory, StressCategory } from '@/types/agro';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CROP_COLORS: Record<string, string> = {
  'Rice/Paddy': '#15803d',
  Wheat: '#d97706',
  Maize: '#eab308',
  Mustard: '#ca8a04',
  Pulses: '#0d9488',
  Vegetables: '#2563eb',
  'Other crops': '#64748b',
};

export const STRESS_COLOR_MAP: Record<StressCategory, string> = {
  Healthy: '#16a34a',
  'Mild Stress': '#eab308',
  'Moderate Stress': '#f97316',
  'Severe Stress': '#dc2626',
};

export const ADVISORY_COLOR_MAP: Record<AdvisoryCategory, string> = {
  'No Irrigation Required': '#16a34a',
  'Irrigation Monitoring Required': '#eab308',
  'Irrigation Recommended': '#f97316',
  'Urgent Irrigation Required': '#dc2626',
};

export function stressBadgeClass(cat: StressCategory): string {
  switch (cat) {
    case 'Healthy':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Mild Stress':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Moderate Stress':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'Severe Stress':
      return 'bg-red-50 text-red-700 border-red-200';
  }
}

export function advisoryBadgeClass(cat: AdvisoryCategory): string {
  switch (cat) {
    case 'No Irrigation Required':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Irrigation Monitoring Required':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Irrigation Recommended':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'Urgent Irrigation Required':
      return 'bg-red-50 text-red-700 border-red-200';
  }
}
