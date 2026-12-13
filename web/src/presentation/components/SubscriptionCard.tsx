import { useState } from 'react';
import {
  ExternalLinkIcon,
  Hash,
  Loader2Icon,
  PencilIcon,
  SendIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { cx } from 'vibe-design';
import type { WebhookState } from '@/domain/monitoring/entities/Activity';
import { salonLabel, salonLink, webhookIdOf } from '@/domain/monitoring/services/relay';
import type {
  CreateSubscriptionInput,
  Subscription,
  UpdateSubscriptionInput,
} from '@/domain/subscription/entities/Subscription';
import { maskWebhookUrl } from '@/domain/subscription/services/message';
import { ConfirmDialog } from '@/presentation/components/ConfirmDialog';
import { SubscriptionForm } from '@/presentation/components/SubscriptionForm';
import { Toggle } from '@/presentation/components/Toggle';
import { errorMessage } from '@/shared/errors';
import { formatDateTime, formatRelative } from '@/shared/utils/formatDate';

interface SubscriptionCardProps {
  subscription: Subscription;
  webhook: WebhookState | null;
  now: number;
  onUpdate: (id: string, input: UpdateSubscriptionInput) => Promise<unknown>;
  onRemove: (id: string) => Promise<void>;
  onSendTest: (id: string) => Promise<void>;
}

export function SubscriptionCard({
  subscription,
  webhook,
  now,
  onUpdate,
  onRemove,
  onSendTest,
}: SubscriptionCardProps) {
  const [editing, setEditing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const channelUrl = `https://www.youtube.com/channel/${subscription.channelId}`;
  const webhookId = webhookIdOf(subscription.webhookUrl);
  const salon = salonLabel({ webhookId, state: webhook });
  const link = salonLink(webhook);
  const dead = webhook?.status === 'missing';

  const toggleEnabled = async (enabled: boolean) => {
    setToggling(true);
    try {
      await onUpdate(subscription.id, { enabled });
      toast.success(enabled ? 'Notifications réactivées' : 'Notifications en pause');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setToggling(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    try {
      await onSendTest(subscription.id);
      toast.success('Message de test envoyé sur Discord');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setTesting(false);
    }
  };

  const remove = async () => {
    setConfirming(false);
    try {
      await onRemove(subscription.id);
      toast.success(`${subscription.channelName} n’est plus suivie`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const saveEdit = async ({ webhookUrl, message, includeShorts }: CreateSubscriptionInput) => {
    await onUpdate(subscription.id, { webhookUrl, message, includeShorts });
    setEditing(false);
    toast.success('Abonnement mis à jour');
  };

  return (
    <article
      id={`abonnement-${subscription.id}`}
      className={cx(
        'panel scroll-mt-24 p-4 transition-opacity',
        !subscription.enabled && 'opacity-70',
      )}
    >
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={channelUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-w-0 items-center gap-1.5 font-display text-base font-semibold hover:text-hud"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-yt shadow-[0_0_6px_var(--c-yt)]" />
              <span className="truncate">{subscription.channelName}</span>
              <ExternalLinkIcon size={13} className="shrink-0 text-muted" />
            </a>
            {subscription.enabled ? (
              <span className="chip border-good/40 text-good">Actif</span>
            ) : (
              <span className="chip border-line text-muted">En pause</span>
            )}
            {!subscription.includeShorts && (
              <span className="chip border-line text-muted">Sans Shorts</span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted">
            <span
              className={cx('inline-flex items-center gap-1', dead ? 'text-bad' : 'text-discord')}
            >
              <Hash size={12} />
              {link ? (
                <a href={link} target="_blank" rel="noreferrer" className="hover:underline">
                  {salon}
                </a>
              ) : (
                salon
              )}
              {dead && ' (webhook introuvable)'}
            </span>
            <span className="num truncate text-[11px] text-faint">
              {maskWebhookUrl(subscription.webhookUrl)}
            </span>
          </div>
        </div>
        <Toggle
          checked={subscription.enabled}
          onChange={toggleEnabled}
          disabled={toggling}
          label={subscription.enabled ? 'Mettre en pause' : 'Réactiver'}
        />
      </header>

      <div className="mt-3 space-y-3">
        {editing ? (
          <SubscriptionForm
            subscription={subscription}
            submitLabel="Enregistrer"
            onSubmit={saveEdit}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <pre className="whitespace-pre-wrap break-words rounded-md border border-line-soft bg-panel-2 px-3 py-2 font-mono text-xs text-text/85">
              {subscription.message}
            </pre>

            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
              <dt className="label !text-[9.5px] leading-5">Dernière vidéo</dt>
              <dd className="min-w-0 truncate leading-5">
                {subscription.lastVideo ? (
                  <a
                    href={subscription.lastVideo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-hud"
                    title={subscription.lastVideo.title}
                  >
                    {subscription.lastVideo.title}
                    <span className="num text-muted">
                      {' '}
                      · {formatDateTime(subscription.lastVideo.publishedAt)}
                    </span>
                  </a>
                ) : (
                  <span className="text-muted">Aucune</span>
                )}
              </dd>
              <dt className="label !text-[9.5px] leading-5">Vérifiée</dt>
              <dd className="leading-5">{formatRelative(subscription.lastCheckedAt, now)}</dd>
              <dt className="label !text-[9.5px] leading-5">Dernière notif</dt>
              <dd className="leading-5">{formatRelative(subscription.lastNotifiedAt, now)}</dd>
            </dl>

            {subscription.lastError && (
              <p className="flex items-start gap-2 rounded-md border border-bad/40 bg-bad/10 px-3 py-2 text-xs text-bad">
                <TriangleAlertIcon size={14} className="mt-px shrink-0" />
                {subscription.lastError}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn"
                onClick={sendTest}
                disabled={testing}
                title="Envoie le message avec la dernière vidéo de la chaîne"
              >
                {testing ? (
                  <Loader2Icon size={14} className="animate-spin" />
                ) : (
                  <SendIcon size={14} />
                )}
                Tester
              </button>
              <button type="button" className="btn" onClick={() => setEditing(true)}>
                <PencilIcon size={14} />
                Modifier
              </button>
              <button
                type="button"
                className="btn border-bad/40 text-bad hover:border-bad hover:text-bad"
                onClick={() => setConfirming(true)}
              >
                <Trash2Icon size={14} />
                Supprimer
              </button>
            </div>
          </>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title={`Arrêter de suivre ${subscription.channelName} ?`}
          confirmLabel="Supprimer"
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        >
          Plus aucune notification ne sera envoyée sur ce webhook pour cette chaîne.
        </ConfirmDialog>
      )}
    </article>
  );
}
