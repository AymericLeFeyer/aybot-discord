import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Loader2Icon, RefreshCwIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Empty, PageHeader, Panel, StatusDot } from 'vibe-design';
import { webhookIdOf } from '@/domain/monitoring/services/relay';
import type { CreateSubscriptionInput } from '@/domain/subscription/entities/Subscription';
import { SubscriptionCard } from '@/presentation/components/SubscriptionCard';
import { SubscriptionForm } from '@/presentation/components/SubscriptionForm';
import { useMonitorStatus, useWebhookStates } from '@/presentation/hooks/useMonitorStatus';
import { useNow } from '@/presentation/hooks/useNow';
import { useSubscriptions } from '@/presentation/hooks/useSubscriptions';
import { errorMessage } from '@/shared/errors';
import { formatRelative } from '@/shared/utils/formatDate';

/** Les abonnements : formulaire d'ajout (à gauche, fixe au défilement) et une carte par chaîne suivie. */
export function SubscriptionsPage() {
  const { subscriptions, loading, error, refresh, create, update, remove, sendTest } =
    useSubscriptions();
  const monitor = useMonitorStatus();
  const { data: webhooks } = useWebhookStates();
  const now = useNow();
  const [checking, setChecking] = useState(false);
  const { hash } = useLocation();

  // arrivée depuis le centre de contrôle : on amène la carte visée à l'écran
  useEffect(() => {
    if (!hash || loading) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' });
  }, [hash, loading]);

  const handleCreate = async (input: CreateSubscriptionInput) => {
    const created = await create(input);
    toast.success(`${created.channelName} est maintenant suivie`);
  };

  const handleCheck = async () => {
    setChecking(true);
    try {
      await monitor.triggerCheck();
      await refresh();
      toast.success('Vérification terminée');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setChecking(false);
    }
  };

  const status = monitor.status;
  const online = status !== null;

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Abonnements"
        title={`Chaînes suivies${loading ? '' : ` (${subscriptions.length})`}`}
        right={
          <>
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
              <StatusDot tone={monitor.loading ? 'none' : online ? 'good' : 'bad'} size={7} />
              {monitor.loading
                ? 'Connexion…'
                : online
                  ? `Vérification toutes les ${status.intervalMinutes} min`
                  : 'Serveur hors ligne'}
              {online && (
                <span className="text-faint">
                  · dernière {formatRelative(status.lastRunAt, now)}
                  {status.nextRunAt && ` · prochaine ${formatRelative(status.nextRunAt, now)}`}
                </span>
              )}
            </span>
            <button
              type="button"
              className="btn"
              onClick={handleCheck}
              disabled={!online || checking}
            >
              {checking ? (
                <Loader2Icon size={14} className="animate-spin" />
              ) : (
                <RefreshCwIcon size={14} />
              )}
              Vérifier maintenant
            </button>
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Panel title="Suivre une chaîne" accent="var(--c-yt)" className="lg:sticky lg:top-8">
          <p className="-mt-1 mb-4 text-[12.5px] text-muted">
            Les vidéos déjà en ligne ne sont pas notifiées, seulement les prochaines.
          </p>
          <SubscriptionForm submitLabel="Ajouter" onSubmit={handleCreate} />
        </Panel>

        <section className="space-y-4" aria-label="Chaînes suivies">
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2Icon size={16} className="animate-spin" /> Chargement…
            </div>
          )}

          {error && (
            <p className="rounded-md border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">
              {error}
            </p>
          )}

          {!loading && !error && subscriptions.length === 0 && (
            <Empty>
              Aucune chaîne suivie pour l’instant. Ajoute ta première chaîne avec le formulaire.
            </Empty>
          )}

          {subscriptions.map((subscription) => (
            <SubscriptionCard
              key={subscription.id}
              subscription={subscription}
              webhook={
                webhooks?.find((w) => w.webhookId === webhookIdOf(subscription.webhookUrl)) ?? null
              }
              now={now}
              onUpdate={update}
              onRemove={remove}
              onSendTest={sendTest}
            />
          ))}
        </section>
      </div>
    </div>
  );
}
