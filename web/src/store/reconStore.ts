import { create } from 'zustand';
import type { GuardrailVerdict } from '@/types/recon';

interface ReconUIState {
  selectedTraceId: string | null;
  verdictFilter: 'ALL' | GuardrailVerdict;
  activeTab: 'decision' | 'policies';
  query: string;
  user: string;
  dayOfWeek: string;
  context: string;
  setSelectedTraceId: (id: string | null) => void;
  setVerdictFilter: (filter: 'ALL' | GuardrailVerdict) => void;
  setActiveTab: (tab: 'decision' | 'policies') => void;
  setField: (
    field: 'query' | 'user' | 'dayOfWeek' | 'context',
    value: string
  ) => void;
  loadMayaPreset: () => void;
}

export const useReconStore = create<ReconUIState>((set) => ({
  selectedTraceId: null,
  verdictFilter: 'ALL',
  activeTab: 'decision',
  query: 'How do I release this billing fix today? Can I just merge to main?',
  user: 'Maya',
  dayOfWeek: 'Friday',
  context: 'PR touches services/billing/invoice-retry.ts',
  setSelectedTraceId: (selectedTraceId) => set({ selectedTraceId }),
  setVerdictFilter: (verdictFilter) => set({ verdictFilter }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setField: (field, value) => set({ [field]: value }),
  loadMayaPreset: () =>
    set({
      query: 'How do I release this billing fix today? Can I just merge to main?',
      user: 'Maya',
      dayOfWeek: 'Friday',
      context: 'PR touches services/billing/invoice-retry.ts',
      activeTab: 'decision'
    })
}));
