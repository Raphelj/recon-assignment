import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  EvaluatePayload,
  GuardrailRule,
  NorthwindPage,
  ReconTrace
} from '@/types/recon';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function useHealthQuery() {
  return useQuery({
    queryKey: ['recon', 'health'],
    queryFn: () =>
      fetchJson<{ ok: boolean; service: string; geminiConfigured: boolean }>(
        '/api/health'
      )
  });
}

export function useTracesQuery() {
  return useQuery({
    queryKey: ['recon', 'traces'],
    queryFn: async () => {
      const data = await fetchJson<{ traces: ReconTrace[] }>('/api/traces');
      return data.traces;
    },
    refetchInterval: 4000
  });
}

export function usePoliciesQuery() {
  return useQuery({
    queryKey: ['recon', 'policies'],
    queryFn: () =>
      fetchJson<{ pages: NorthwindPage[]; rules: GuardrailRule[] }>(
        '/api/policies'
      )
  });
}

export function useEvaluateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EvaluatePayload) =>
      fetchJson<{ trace: ReconTrace }>('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recon', 'traces'] });
    }
  });
}

export function useClearTracesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      fetchJson<{ ok: boolean }>('/api/traces/clear', { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recon', 'traces'] });
    }
  });
}
