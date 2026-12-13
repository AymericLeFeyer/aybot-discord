import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateSubscriptionInput,
  Subscription,
  UpdateSubscriptionInput,
} from '@/domain/subscription/entities/Subscription';
import { useCases } from '@/infrastructure/container';
import { errorMessage } from '@/shared/errors';

const REFRESH_INTERVAL_MS = 30_000;
export const SUBSCRIPTIONS_KEY = ['subscriptions'];

export function useSubscriptions() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: SUBSCRIPTIONS_KEY,
    queryFn: () => useCases.listSubscriptions.execute(),
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  const set = (fn: (current: Subscription[]) => Subscription[]) =>
    qc.setQueryData<Subscription[]>(SUBSCRIPTIONS_KEY, (current = []) => fn(current));
  // les webhooks et le journal dépendent des abonnements
  const touch = () => {
    void qc.invalidateQueries({ queryKey: ['webhooks'] });
    void qc.invalidateQueries({ queryKey: ['activity'] });
  };

  const create = async (input: CreateSubscriptionInput) => {
    const created = await useCases.createSubscription.execute(input);
    set((current) => [created, ...current]);
    touch();
    return created;
  };

  const update = async (id: string, input: UpdateSubscriptionInput) => {
    const updated = await useCases.updateSubscription.execute(id, input);
    set((current) => current.map((s) => (s.id === updated.id ? updated : s)));
    if (input.webhookUrl !== undefined) touch();
    return updated;
  };

  const remove = async (id: string) => {
    await useCases.deleteSubscription.execute(id);
    set((current) => current.filter((s) => s.id !== id));
    touch();
  };

  const sendTest = async (id: string) => {
    try {
      await useCases.sendTestNotification.execute(id);
    } finally {
      void qc.invalidateQueries({ queryKey: ['activity'] });
    }
  };

  return {
    subscriptions: query.data ?? [],
    loading: query.isPending,
    error: query.error ? errorMessage(query.error) : null,
    refresh: async () => {
      await query.refetch();
    },
    create,
    update,
    remove,
    sendTest,
  };
}
