import { Link } from 'react-router';
import { Empty, Notice, PageHeader, Panel, StatusDot, cx, fmt } from 'vibe-design';
import { salonLabel } from '@/domain/monitoring/services/relay';
import {
  useActivity,
  useMonitorStatus,
  useWebhookStates,
} from '@/presentation/hooks/useMonitorStatus';
import { useNow } from '@/presentation/hooks/useNow';
import { useSubscriptions } from '@/presentation/hooks/useSubscriptions';
import { formatDateTime, formatRelative } from '@/shared/utils/formatDate';

const ROWS = 30;
const hm = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** Journal : envois Discord, publications lues dans les flux, passages du poller. */
export function JournalPage() {
  const { data: activity, isPending, isError } = useActivity();
  const { data: webhooks } = useWebhookStates();
  const { subscriptions } = useSubscriptions();
  const monitor = useMonitorStatus();
  const now = useNow();

  const channelName = (id: string) =>
    subscriptions.find((s) => s.channelId === id)?.channelName ?? id;
  const shortsOff = (id: string) => {
    const subs = subscriptions.filter((s) => s.channelId === id && s.enabled);
    return subs.length > 0 && subs.every((s) => !s.includeShorts);
  };
  const salon = (webhookId: string | null) =>
    webhookId
      ? salonLabel({ webhookId, state: webhooks?.find((w) => w.webhookId === webhookId) ?? null })
      : '—';

  const videos = Object.entries(activity?.feeds ?? {})
    .flatMap(([channelId, feed]) => feed.videos.map((v) => ({ ...v, channelId })))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, ROWS);
  const runs = [...(activity?.runs ?? [])].reverse().slice(0, ROWS);
  const deliveries = activity?.deliveries.slice(0, ROWS) ?? [];

  return (
    <div className="space-y-5">
      <PageHeader kicker="Journal" title="Activité du relais" />
      {activity && (
        <Notice>
          Journal tenu en mémoire depuis le démarrage du serveur,{' '}
          <span className="num">{formatRelative(activity.startedAt, now)}</span> (
          {formatDateTime(activity.startedAt)}) : il repart de zéro à chaque redémarrage.
        </Notice>
      )}
      {isError && <Notice tone="warn">Le serveur ne répond pas : journal indisponible.</Notice>}

      <div className="grid gap-5 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Envois Discord" accent="var(--c-discord)">
          {deliveries.length ? (
            <ul className="divide-y divide-line-soft">
              {deliveries.map((d, i) => (
                <li key={`${d.at}-${i}`} className="flex items-start gap-3 py-2 text-[13px]">
                  <span className="mt-1.5">
                    <StatusDot tone={d.ok ? 'good' : 'bad'} size={7} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold">{d.channelName ?? '—'}</span>
                      <span className="text-faint">→</span>
                      <span className="text-discord">#{salon(d.webhookId)}</span>
                      {d.kind === 'test' && (
                        <span className="chip border-line text-muted">test</span>
                      )}
                    </div>
                    {d.videoTitle && (
                      <a
                        href={d.videoUrl ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate text-muted hover:text-hud"
                      >
                        {d.videoTitle}
                      </a>
                    )}
                    {d.error && <div className="text-[12px] text-bad">{d.error}</div>}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="num text-[12px]">{hm(d.at)}</div>
                    <div className="num text-[11px] text-faint">{fmt(d.latencyMs)} ms</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>
              {isPending
                ? 'Chargement…'
                : 'Aucun envoi depuis le démarrage : les nouvelles vidéos et les tests apparaîtront ici.'}
            </Empty>
          )}
        </Panel>

        <Panel title="Publications lues" accent="var(--c-yt)">
          {videos.length ? (
            <ul className="divide-y divide-line-soft">
              {videos.map((v) => (
                <li
                  key={`${v.channelId}-${v.id}`}
                  className="flex items-center gap-3 py-2 text-[13px]"
                >
                  <span
                    className={cx(
                      'h-2 w-2 shrink-0 rounded-full',
                      v.isShort ? 'bg-short' : 'bg-yt',
                    )}
                    title={v.isShort ? 'Short' : 'Vidéo'}
                  />
                  <div className="min-w-0 flex-1">
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate hover:text-hud"
                      title={v.title}
                    >
                      {v.title}
                    </a>
                    <div className="truncate text-[12px] text-muted">
                      {channelName(v.channelId)}
                      {v.isShort && (
                        <span className={shortsOff(v.channelId) ? 'text-faint' : 'text-short'}>
                          {' '}
                          · Short{shortsOff(v.channelId) && ' (non notifié)'}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="num shrink-0 text-[12px] text-muted">
                    {formatRelative(v.publishedAt, now)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>
              {isPending
                ? 'Chargement…'
                : 'Aucun flux lu pour l’instant (premier passage en cours).'}
            </Empty>
          )}
        </Panel>
      </div>

      <Panel
        title="Passages du poller"
        accent="var(--hud)"
        right={
          monitor.status && (
            <span className="label !text-[9.5px]">
              toutes les {monitor.status.intervalMinutes} min
            </span>
          )
        }
      >
        {runs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="label text-left !text-[9.5px]">
                  <th className="pb-2 font-normal">Heure</th>
                  <th className="pb-2 text-right font-normal">Vérifiés</th>
                  <th className="pb-2 text-right font-normal">Notifiés</th>
                  <th className="pb-2 text-right font-normal">Erreurs</th>
                  <th className="pb-2 text-right font-normal">Durée</th>
                </tr>
              </thead>
              <tbody className="num">
                {runs.map((r) => (
                  <tr key={r.at} className="border-t border-line-soft">
                    <td className="py-1.5">
                      {new Date(r.at).toLocaleString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-1.5 text-right">{r.checked}</td>
                    <td className={cx('py-1.5 text-right', r.notified > 0 && 'text-hud')}>
                      {r.notified}
                    </td>
                    <td className={cx('py-1.5 text-right', r.errors > 0 && 'text-bad')}>
                      {r.errors}
                    </td>
                    <td className="py-1.5 text-right text-muted">
                      {fmt(r.durationMs / 1000, 1)} s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>{isPending ? 'Chargement…' : 'Aucun passage terminé pour l’instant.'}</Empty>
        )}
      </Panel>

      <p className="text-center text-[12px] text-faint">
        Pour corriger une erreur, ouvre l’abonnement concerné dans{' '}
        <Link to="/abonnements" className="text-hud hover:underline">
          Abonnements
        </Link>
        .
      </p>
    </div>
  );
}
