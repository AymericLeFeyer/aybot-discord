import { useState, type FormEvent } from 'react';
import { Loader2Icon } from 'lucide-react';
import { cx } from 'vibe-design';
import type {
  CreateSubscriptionInput,
  Subscription,
} from '@/domain/subscription/entities/Subscription';
import { DEFAULT_MESSAGE, isDiscordWebhookUrl } from '@/domain/subscription/services/message';
import { MessageEditor } from '@/presentation/components/MessageEditor';
import { MessagePreview } from '@/presentation/components/MessagePreview';
import { Toggle } from '@/presentation/components/Toggle';
import { errorMessage } from '@/shared/errors';

const LABEL = 'label block !text-[10px]';
const HINT = 'text-[11.5px] text-muted';

interface SubscriptionFormProps {
  /** Abonnement existant : mode édition (la chaîne n'est plus modifiable). */
  subscription?: Subscription;
  submitLabel: string;
  onSubmit: (input: CreateSubscriptionInput) => Promise<void>;
  onCancel?: () => void;
}

export function SubscriptionForm({
  subscription,
  submitLabel,
  onSubmit,
  onCancel,
}: SubscriptionFormProps) {
  const [channel, setChannel] = useState('');
  const [webhookUrl, setWebhookUrl] = useState(subscription?.webhookUrl ?? '');
  const [message, setMessage] = useState(subscription?.message ?? DEFAULT_MESSAGE);
  const [includeShorts, setIncludeShorts] = useState(subscription?.includeShorts ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openedAt] = useState(() => new Date().toISOString());

  const idPrefix = subscription ? `edit-${subscription.id}` : 'create';
  const webhookInvalid = webhookUrl.trim() !== '' && !isDiscordWebhookUrl(webhookUrl);
  const lastVideo = subscription?.lastVideo;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ channel, webhookUrl: webhookUrl.trim(), message, includeShorts });
      if (!subscription) {
        setChannel('');
        setWebhookUrl('');
        setMessage(DEFAULT_MESSAGE);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!subscription && (
        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-channel`} className={LABEL}>
            Chaîne YouTube
          </label>
          <input
            id={`${idPrefix}-channel`}
            className="w-full"
            value={channel}
            onChange={(event) => setChannel(event.target.value)}
            placeholder="https://www.youtube.com/@MaChaine"
            required
            autoComplete="off"
          />
          <p className={HINT}>URL de la chaîne, @handle ou ID UC…</p>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-webhook`} className={LABEL}>
          Webhook Discord
        </label>
        <input
          id={`${idPrefix}-webhook`}
          className={cx('w-full font-mono text-xs', webhookInvalid && '!border-bad')}
          type="url"
          value={webhookUrl}
          onChange={(event) => setWebhookUrl(event.target.value)}
          placeholder="https://discord.com/api/webhooks/…"
          aria-invalid={webhookInvalid}
          required
          autoComplete="off"
        />
        <p className={cx(HINT, webhookInvalid && '!text-bad')}>
          {webhookInvalid
            ? 'Cette URL ne ressemble pas à un webhook Discord.'
            : 'Salon Discord → Paramètres → Intégrations → Webhooks → Copier l’URL.'}
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-message`} className={LABEL}>
          Message
        </label>
        <MessageEditor id={`${idPrefix}-message`} value={message} onChange={setMessage} />
      </div>

      <div className="space-y-1.5">
        <span className={LABEL}>Aperçu</span>
        <MessagePreview
          template={message}
          values={{
            title: lastVideo?.title ?? 'Ma nouvelle vidéo',
            url: lastVideo?.url ?? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            channel: subscription?.channelName ?? (channel.trim() || 'Ma chaîne'),
            date: new Date(lastVideo?.publishedAt ?? openedAt).toLocaleString('fr-FR'),
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-4">
        <label htmlFor={`${idPrefix}-shorts`} className="flex flex-col gap-0.5">
          <span className="text-sm">Inclure les Shorts</span>
          <span className={HINT}>Notifier aussi les vidéos courtes</span>
        </label>
        <Toggle id={`${idPrefix}-shorts`} checked={includeShorts} onChange={setIncludeShorts} />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad"
        >
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel} disabled={submitting}>
            Annuler
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={submitting || webhookInvalid}>
          {submitting && <Loader2Icon size={14} className="animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
