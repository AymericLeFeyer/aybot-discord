// Cadre de l'app : celui de Vibe Design, avec la navigation et l'état des services externes d'AyBot.
import { Gauge, ListChecks, ScrollText } from 'lucide-react';
import {
  AppShell,
  RefreshButton,
  SidebarSection,
  SourceRow,
  StatusRow,
  type NavItem,
} from 'vibe-design';
import {
  useActivity,
  useMonitorStatus,
  useWebhookStates,
} from '@/presentation/hooks/useMonitorStatus';

const NAV: NavItem[] = [
  { to: '/', label: 'Contrôle', icon: Gauge, end: true },
  { to: '/abonnements', label: 'Abonnements', short: 'Chaînes', icon: ListChecks },
  { to: '/journal', label: 'Journal', icon: ScrollText },
];

const time = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : null);

export function Layout() {
  const monitor = useMonitorStatus();
  const { data: activity } = useActivity();
  const { data: webhooks } = useWebhookStates();
  const status = monitor.status;
  const interval = status?.intervalMinutes ?? 5;
  const check = () => monitor.triggerCheck();

  const yt = activity?.youtube;
  const ytError =
    yt?.lastError && (time(yt.lastErrorAt) ?? 0) > (time(yt.lastOkAt) ?? 0) ? yt.lastError : null;

  // Discord : dernier contact réussi (envoi ou lecture d'un webhook) ; erreur si un webhook a disparu
  // ou si le dernier envoi a échoué
  const dc = activity?.discord;
  const probedOk = (webhooks ?? [])
    .filter((w) => w.status === 'ok')
    .map((w) => time(w.checkedAt) ?? 0);
  const dcAt = Math.max(time(dc?.lastOkAt) ?? 0, ...probedOk) || null;
  const missing = (webhooks ?? []).filter((w) => w.status !== 'ok');
  const dcError = missing.length
    ? `${missing.length} webhook${missing.length > 1 ? 's' : ''} en défaut : ${missing[0]!.error}`
    : dc?.lastError && (time(dc.lastErrorAt) ?? 0) > (time(dc.lastOkAt) ?? 0)
      ? dc.lastError
      : null;

  return (
    <AppShell
      brand={{ name: 'AyBot', tagline: 'YouTube → Discord', icon: '/logo.svg' }}
      nav={NAV}
      actions={<RefreshButton run={check} title="Vérifier les chaînes maintenant" size={18} />}
      sidebar={
        <SidebarSection
          title="Services"
          action={<RefreshButton run={check} title="Vérifier les chaînes maintenant" />}
        >
          {/* le poller lit les flux toutes les `interval` minutes ; les webhooks sont relus au plus tous les quarts d'heure */}
          <SourceRow
            label="YouTube (RSS)"
            at={time(yt?.lastOkAt)}
            error={ytError}
            stale={3 * interval * 60_000}
          />
          <SourceRow
            label="Discord"
            at={dcAt}
            error={dcError}
            configured={(webhooks?.length ?? 1) > 0}
            stale={30 * 60_000}
          />
          <StatusRow
            label="Veille"
            tone={status ? (status.running ? 'info' : 'good') : 'bad'}
            pulse={!!status?.running}
            value={status ? (status.running ? 'en cours' : `${interval} min`) : 'hors ligne'}
            valueClass={status ? undefined : 'text-bad'}
            title={
              status
                ? `Vérification des chaînes toutes les ${interval} min`
                : 'Le serveur ne répond pas'
            }
          />
        </SidebarSection>
      }
    />
  );
}
