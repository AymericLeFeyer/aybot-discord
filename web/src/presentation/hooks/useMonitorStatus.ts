import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCases } from '@/infrastructure/container';

const REFRESH_INTERVAL_MS = 30_000;
const STATUS_KEY = ['status'];

/** `status === null` : serveur hors ligne. */
export function useMonitorStatus() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: STATUS_KEY,
    queryFn: () => useCases.getMonitorStatus.execute(),
    refetchInterval: REFRESH_INTERVAL_MS,
    retry: false,
  });
  return {
    status: query.isError ? null : (query.data ?? null),
    loading: query.isPending,
    /** Lance une vérification et attend la fin (erreur 409 si une autre est en cours). */
    triggerCheck: async () => {
      qc.setQueryData(STATUS_KEY, await useCases.triggerCheck.execute());
    },
  };
}

/** Journal d'activité du serveur (en mémoire depuis son démarrage). */
export function useActivity() {
  return useQuery({
    queryKey: ['activity'],
    queryFn: () => useCases.getActivity.execute(),
    refetchInterval: REFRESH_INTERVAL_MS,
  });
}

/** État des webhooks Discord (le serveur les relit au plus tous les quarts d'heure). */
export function useWebhookStates() {
  return useQuery({
    queryKey: ['webhooks'],
    queryFn: () => useCases.getWebhookStates.execute(),
    refetchInterval: 5 * 60_000,
    staleTime: 60_000,
  });
}
