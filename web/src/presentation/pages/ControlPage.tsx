// Centre de contrôle : le scan du relais, « En bref », les indices et quelques chiffres du serveur.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { CalendarDays, Hash, MonitorPlay, Radar, Workflow, type LucideIcon } from 'lucide-react';
import {
  BriefTag,
  HudPop,
  Indices,
  Notice,
  PageHeader,
  Panel,
  Stat,
  ago,
  cx,
  dur,
  fmt,
  useDismiss,
  useMedia,
} from 'vibe-design';
import {
  buildRelay,
  channelActivity,
  reactivity,
  reliability,
  salonLabel,
  type Relay,
  type Tone,
} from '@/domain/monitoring/services/relay';
import { RelayScan } from '@/presentation/components/RelayScan';
import {
  useActivity,
  useMonitorStatus,
  useWebhookStates,
} from '@/presentation/hooks/useMonitorStatus';
import { useNow } from '@/presentation/hooks/useNow';
import { useSubscriptions } from '@/presentation/hooks/useSubscriptions';

const time = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : 0);
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

export function ControlPage() {
  const now = useNow(1000);
  const { subscriptions, loading } = useSubscriptions();
  const monitor = useMonitorStatus();
  const { data: activity } = useActivity();
  const { data: webhooks } = useWebhookStates();
  const status = monitor.status;
  const interval = status?.intervalMinutes ?? 5;

  // le relais ne change qu'avec les données : on le recalcule à la minute, pas à chaque seconde du compte à rebours
  const minute = Math.floor(now / 60_000);
  const relay = useMemo(
    () => buildRelay(subscriptions, activity, webhooks, interval, minute * 60_000),
    [subscriptions, activity, webhooks, interval, minute],
  );
  const rel = reliability(subscriptions, webhooks);
  const act = channelActivity(relay.channels);
  const react = reactivity(subscriptions, activity, interval);

  // « En bref » → zone ouverte sur le scan
  const [focus, setFocus] = useState<string | null>(null);
  const [pin, setPin] = useState<{ key: string; n: number } | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const scanRef = useRef<HTMLDivElement>(null);
  const pick = (zone: string | null) => {
    setPin(zone ? { key: zone, n: Date.now() } : null);
    const r = scanRef.current?.getBoundingClientRect();
    if (zone && r && (r.bottom < 120 || r.top > window.innerHeight - 120)) {
      scanRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const runs24 = (activity?.runs ?? []).filter((r) => now - time(r.at) < 86_400_000);
  const dc = activity?.discord;
  const yt = activity?.youtube;

  return (
    <div className="space-y-5 lg:space-y-4">
      <PageHeader
        kicker="Centre de contrôle"
        title="AyBot"
        right={
          <Link to="/abonnements" className="label hover:text-hud">
            abonnements →
          </Link>
        }
      />
      {!monitor.loading && !status && (
        <Notice tone="warn">
          Le serveur du bot ne répond pas : les chiffres affichés peuvent être anciens.
        </Notice>
      )}
      {!loading && subscriptions.length === 0 && (
        <Notice
          action={
            <Link to="/abonnements" className="btn btn-primary">
              Ajouter
            </Link>
          }
        >
          Aucune chaîne suivie pour l’instant : ajoute une chaîne YouTube et le webhook du salon
          Discord.
        </Notice>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr] lg:gap-4 [&>*]:min-w-0">
        <div ref={scanRef} className="scroll-mt-20">
          <Panel className="h-full overflow-hidden !p-0">
            <RelayScan
              relay={relay}
              status={status}
              activity={activity}
              now={now}
              loading={loading || monitor.loading}
              focus={focus}
              pin={pin}
              onPin={setPinned}
            />
          </Panel>
        </div>

        <div className="flex flex-col gap-5 lg:gap-4">
          <Panel title="En bref" accent="var(--hud)" className="flex-1">
            <Brief
              relay={relay}
              now={now}
              interval={interval}
              status={status}
              activity={activity}
              rel={rel}
              act={act}
              active={pinned}
              onFocus={setFocus}
              onPick={pick}
            />
          </Panel>
          <Panel title="Indices" accent="var(--hud)">
            <Indices
              items={[
                {
                  key: 'fiabilite',
                  label: 'Fiabilité',
                  value: rel.value,
                  color: 'var(--hud)',
                  title: 'Indice de fiabilité',
                  explain: (
                    <>
                      <p>
                        La part des abonnements actifs qui fonctionnent : pas d’erreur au dernier
                        passage (flux YouTube lu, envoi Discord réussi) et un webhook qui répond
                        encore. <b>100</b> = tout passe.
                      </p>
                      <p>
                        Calcul : abonnements sains ÷ abonnements actifs. Aujourd’hui{' '}
                        <b>{rel.healthy}</b> sur <b>{rel.active}</b>
                        {rel.errors ? (
                          <>
                            , dont <b>{rel.errors}</b> en erreur
                          </>
                        ) : (
                          ''
                        )}
                        {rel.deadWebhooks ? (
                          <>
                            {' '}
                            et <b>{rel.deadWebhooks}</b> au webhook en défaut
                          </>
                        ) : (
                          ''
                        )}
                        .
                      </p>
                    </>
                  ),
                },
                {
                  key: 'activite',
                  label: 'Activité',
                  value: act.value,
                  color: 'var(--c-yt)',
                  title: 'Indice d’activité',
                  explain: (
                    <>
                      <p>
                        La part des chaînes suivies qui ont publié au moins une vidéo (ou un Short)
                        ces 7 derniers jours, d’après le dernier flux RSS lu. <b>100</b> = toutes
                        ont publié, <b>0</b> = aucune.
                      </p>
                      <p>
                        Calcul : chaînes qui ont publié ÷ chaînes actives au flux lu. Aujourd’hui{' '}
                        <b>{act.publishing}</b> sur <b>{act.known}</b>, pour{' '}
                        <b>{plural(act.videos, 'vidéo')}</b> en tout.
                      </p>
                    </>
                  ),
                },
                {
                  key: 'reactivite',
                  label: 'Réactivité',
                  value: react.value,
                  color: 'var(--c-discord)',
                  title: 'Indice de réactivité',
                  explain: (
                    <>
                      <p>
                        Le délai médian entre la mise en ligne d’une vidéo et son message sur
                        Discord. <b>100</b> tant qu’il reste sous <b>{dur(react.good)}</b> (un
                        intervalle de {interval} min + 10 min de retard habituel du flux RSS),{' '}
                        <b>0</b> à 2 h et au-delà, linéaire entre les deux.
                      </p>
                      <p>
                        {react.median === null ? (
                          'Pas encore de notification mesurée : il faut une vidéo relayée (journal du serveur ou dernière notification de chaque abonnement).'
                        ) : (
                          <>
                            Médiane <b>{dur(react.median)}</b> sur{' '}
                            <b>{plural(react.samples, 'notification')}</b> (envois du journal et
                            dernière notification de chaque abonnement si elle suit la vidéo de
                            moins de 24 h).
                          </>
                        )}
                      </p>
                    </>
                  ),
                },
              ]}
            />
          </Panel>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Passages · 24 h"
          value={fmt(runs24.length)}
          color="var(--hud)"
          sub={
            runs24.length
              ? `${runs24.filter((r) => r.errors > 0).length} avec erreur, ${fmt(runs24.reduce((n, r) => n + r.durationMs, 0) / runs24.length / 1000, 1)} s en moyenne`
              : 'depuis le démarrage'
          }
        />
        <Stat
          label="Notifications"
          value={fmt(runs24.reduce((n, r) => n + r.notified, 0))}
          unit="en 24 h"
          color="var(--c-discord)"
          sub={`${plural(dc?.okCount ?? 0, 'envoi')} réussi${(dc?.okCount ?? 0) > 1 ? 's' : ''}, ${plural(dc?.errorCount ?? 0, 'échec')}`}
        />
        <Stat
          label="Latence Discord"
          value={dc?.avgLatencyMs != null ? fmt(dc.avgLatencyMs) : '—'}
          unit="ms"
          color="var(--c-discord)"
          sub={
            webhooks?.length
              ? `webhooks relus : ${fmt(avg(webhooks.map((w) => w.latencyMs)))} ms`
              : 'moyenne des envois'
          }
        />
        <Stat
          label="Flux YouTube"
          value={fmt(yt?.okCount ?? 0)}
          unit="lus"
          color="var(--c-yt)"
          sub={`${yt?.avgLatencyMs != null ? `${fmt(yt.avgLatencyMs)} ms par flux` : 'aucun encore'}${yt?.errorCount ? `, ${plural(yt.errorCount, 'échec')}` : ''}`}
        />
      </div>
    </div>
  );
}

function avg(xs: (number | null)[]) {
  const ok = xs.filter((x): x is number => x !== null);
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
}

/** « En bref » : une pastille par sujet ; un clic ouvre la zone correspondante du scan (ordinateur) ou une fenêtre HUD (téléphone). */
function Brief({
  relay,
  now,
  interval,
  status,
  activity,
  rel,
  act,
  active,
  onFocus,
  onPick,
}: {
  relay: Relay;
  now: number;
  interval: number;
  status: ReturnType<typeof useMonitorStatus>['status'];
  activity: ReturnType<typeof useActivity>['data'];
  rel: ReturnType<typeof reliability>;
  act: ReturnType<typeof channelActivity>;
  active: string | null;
  onFocus: (k: string | null) => void;
  onPick: (k: string | null) => void;
}) {
  const desktop = useMedia('(min-width: 1024px)');
  const [open, setOpen] = useState<string | null>(null);
  const box = useDismiss<HTMLDivElement>(open !== null, () => setOpen(null));
  const { channels, salons } = relay;

  const paused = channels.filter((c) => !c.enabled).length;
  const broken = channels.find((c) => c.error);
  const badSalon = salons.find((s) => s.tone === 'bad') ?? salons.find((s) => s.tone === 'warn');
  const relayTone: Tone = !channels.length
    ? 'none'
    : rel.errors || rel.deadWebhooks
      ? 'bad'
      : rel.active === 0
        ? 'warn'
        : 'good';

  const yt = activity?.youtube;
  const ytFailing = !!yt?.lastError && time(yt.lastErrorAt) > time(yt.lastOkAt);
  const late = !!status?.lastRunAt && now - time(status.lastRunAt) > 3 * interval * 60_000;
  const watchTone: Tone = !status ? 'bad' : ytFailing ? 'bad' : late ? 'warn' : 'good';
  const next = status?.nextRunAt ? Math.max(0, time(status.nextRunAt) - now) : null;

  const probed = salons.filter((s) => s.state);
  const okHooks = probed.filter((s) => s.state?.status === 'ok').length;
  const discordTone: Tone = !salons.length
    ? 'none'
    : salons.some((s) => s.tone === 'bad')
      ? 'bad'
      : salons.some((s) => s.tone === 'warn')
        ? 'warn'
        : probed.length
          ? 'good'
          : 'ok';
  const hookLatency = avg(probed.map((s) => s.state?.latencyMs ?? null));

  // la vidéo la plus récente parmi les flux lus (ou la dernière connue de chaque chaîne)
  const newest = channels
    .map((c) => {
      const v = c.videos[0] ?? c.lastVideo;
      return v
        ? { c, title: v.title, at: v.publishedAt, short: 'isShort' in v && v.isShort }
        : null;
    })
    .filter((x) => x !== null)
    .sort((a, b) => time(b.at) - time(a.at))[0];
  const relayed = newest && time(newest.c.lastNotifiedAt) >= time(newest.at);

  const busiest = [...channels].sort((a, b) => b.week.length - a.week.length)[0];
  const shorts = channels.reduce((n, c) => n + c.week.filter((v) => v.isShort).length, 0);

  const items: {
    key: string;
    zone: string | null;
    label: string;
    icon: LucideIcon;
    color: string;
    tone: Tone;
    word?: string;
    text: ReactNode;
    wide?: boolean;
  }[] = [
    {
      key: 'relais',
      zone: broken ? `ch:${broken.channelId}` : 'core',
      label: 'Relais',
      icon: Workflow,
      color: 'var(--hud)',
      wide: true,
      tone: relayTone,
      text: channels.length
        ? `${plural(channels.length, 'chaîne')} YouTube vers ${plural(salons.length, 'salon')} Discord${paused ? `, ${paused} en pause` : ''}${rel.errors ? `, ${rel.errors} en erreur` : ''}${rel.deadWebhooks ? `, ${plural(rel.deadWebhooks, 'webhook')} en défaut` : ''}${!rel.errors && !rel.deadWebhooks ? ' : tout passe.' : '.'}`
        : 'Aucune chaîne suivie pour l’instant.',
    },
    {
      key: 'veille',
      zone: 'core',
      label: 'Veille YouTube',
      icon: Radar,
      color: 'var(--c-yt)',
      tone: watchTone,
      word: !status ? 'Hors ligne' : undefined,
      text: !status
        ? 'Le serveur ne répond pas.'
        : ytFailing
          ? `Flux en échec : ${yt?.lastError}`
          : `Passage ${status.lastRunAt ? ago(time(status.lastRunAt)) : 'pas encore'}${status.running ? ', vérification en cours' : next !== null ? `, prochain dans ${next < 60_000 ? 'moins d’une minute' : dur(next)}` : ''}.`,
    },
    {
      key: 'discord',
      zone: badSalon ? `sl:${badSalon.webhookId}` : salons[0] ? `sl:${salons[0].webhookId}` : null,
      label: 'Discord',
      icon: Hash,
      color: 'var(--c-discord)',
      tone: discordTone,
      text: !salons.length
        ? 'Aucun webhook.'
        : badSalon && badSalon.tone === 'bad'
          ? `${salonLabel(badSalon)} ${badSalon.state?.status === 'missing' ? 'introuvable (supprimé ?)' : badSalon.error ? ': envoi en échec' : 'injoignable'}.`
          : probed.length
            ? `${okHooks} webhook${okHooks > 1 ? 's' : ''} sur ${salons.length} répond${okHooks > 1 ? 'ent' : ''}${hookLatency !== null ? `, ${fmt(hookLatency)} ms` : ''}.`
            : 'Lecture des webhooks en cours…',
    },
    {
      key: 'video',
      zone: newest ? `ch:${newest.c.channelId}` : null,
      label: 'Dernière vidéo',
      icon: MonitorPlay,
      color: 'var(--c-yt)',
      tone: !newest ? 'none' : relayed ? 'good' : 'ok',
      word: !newest ? undefined : relayed ? 'Relayée' : 'Non relayée',
      text: newest
        ? `« ${newest.title} » de ${newest.c.name}, ${ago(time(newest.at))}${newest.short ? ' (Short)' : ''}.`
        : 'Aucune vidéo connue.',
    },
    {
      key: 'semaine',
      zone: busiest && busiest.week.length ? `ch:${busiest.channelId}` : null,
      label: 'Cette semaine',
      icon: CalendarDays,
      color: 'var(--c-short)',
      tone: !act.known ? 'none' : act.videos ? 'ok' : 'warn',
      word: !act.known ? undefined : act.videos ? 'Normal' : 'Calme',
      text: act.known
        ? `${plural(act.videos, 'vidéo')} par ${plural(act.publishing, 'chaîne')} en 7 j${shorts ? `, dont ${plural(shorts, 'Short')}` : ''}${busiest && busiest.week.length ? ` ; la plus active : ${busiest.name}` : ''}.`
        : 'Flux pas encore lus depuis le démarrage du serveur.',
    },
  ];

  return (
    <div ref={box} className="grid gap-2.5 sm:grid-cols-2">
      {items.map((it) => {
        const on = desktop ? !!it.zone && active === it.zone : open === it.key;
        if (!desktop && on) {
          return (
            <HudPop
              key={it.key}
              title={it.label}
              color={it.color}
              tone={it.tone}
              word={it.word}
              icon={it.icon}
              onClose={() => setOpen(null)}
              className={cx('w-full max-w-none', it.wide && 'sm:col-span-2')}
            >
              <p className="text-sm">{it.text}</p>
              <p className="mt-1 text-[11px] text-faint">Le détail est dans le scan, au-dessus.</p>
            </HudPop>
          );
        }
        return (
          <BriefTag
            key={it.key}
            icon={it.icon}
            label={it.label}
            tone={it.tone}
            word={it.word}
            text={it.text}
            color={it.color}
            on={on}
            wide={it.wide}
            onPointerDown={(e) => desktop && e.nativeEvent.stopImmediatePropagation()}
            onClick={() => (desktop ? it.zone && onPick(on ? null : it.zone) : setOpen(it.key))}
            onMouseEnter={() => desktop && onFocus(it.zone)}
            onMouseLeave={() => desktop && onFocus(null)}
          />
        );
      })}
    </div>
  );
}
