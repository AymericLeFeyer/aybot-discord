// Scan du relais : le cœur du bot au centre, les chaînes YouTube à gauche, les salons Discord à droite.
// Le cadran extérieur montre les vidéos publiées ces 7 derniers jours (maintenant en haut, le passé dans le sens
// des aiguilles d'une montre), l'anneau du milieu les derniers passages du poller, l'anneau intérieur le compte
// à rebours jusqu'au prochain. Les traits relient chaque chaîne et chaque salon au cœur ; des paquets y circulent
// quand une vidéo a été relayée ces dernières 24 h. Survol = la zone s'allume, clic = une fenêtre HUD.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Bot, Hash, MonitorPlay, type LucideIcon } from 'lucide-react';
import { HudPop, HudStat, StatusDot, ago, cx, fmt, useDismiss } from 'vibe-design';
import type { Activity } from '@/domain/monitoring/entities/Activity';
import type { MonitorStatus } from '@/domain/monitoring/entities/MonitorStatus';
import {
  DAY,
  WEEK,
  cycleProgress,
  salonLabel,
  salonLink,
  webhookIdOf,
  type ChannelNode,
  type Relay,
  type SalonNode,
  type Tone,
} from '@/domain/monitoring/services/relay';

type Tag = {
  key: string;
  side: 'left' | 'right' | 'center';
  label: string;
  icon: LucideIcon;
  color: string;
  tone: Tone;
  value: string;
  sub?: string;
  body: ReactNode;
  /** chaînes et salons reliés (allumés avec elle) */
  links: string[];
  enabled: boolean;
  error: boolean;
  recent: boolean;
  more?: number;
};

const TAG_W = 160;
const TAG_H = 58;
const time = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : 0);
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
const since = (iso: string | null | undefined) => (iso ? ago(time(iso)) : 'jamais');
const countdown = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function RelayScan({
  relay,
  status,
  activity,
  now,
  loading,
  pin,
  onPin,
  focus,
}: {
  relay: Relay;
  status: MonitorStatus | null;
  activity?: Activity;
  now: number;
  loading: boolean;
  pin?: { key: string; n: number } | null;
  onPin?: (k: string | null) => void;
  focus?: string | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const mobile = size.w > 0 && size.w < 600;

  const W = size.w;
  const H = mobile ? Math.min(W * 0.92, 380) : size.h;
  const cxp = W / 2;
  const cyp = H * (mobile ? 0.54 : 0.5);
  const R = mobile
    ? Math.min(H * 0.36, W * 0.38)
    : Math.max(80, Math.min(H * 0.36, (W - 2 * (TAG_W + 12) - 2 * 34) / 2));
  const interval = status?.intervalMinutes ?? 5;

  const { channels, salons } = relay;
  const salonName = (id: string) => {
    const s = salons.find((x) => x.webhookId === id);
    return s ? salonLabel(s) : id;
  };
  const channelName = (id: string) => channels.find((c) => c.channelId === id)?.name ?? id;
  const recent = (iso: string | null) => !!iso && now - time(iso) < DAY;

  // capacité de chaque colonne d'étiquettes ; au-delà, une étiquette « + N autres »
  const cap = mobile ? 99 : Math.max(2, Math.floor((H - 70) / (TAG_H + 8)));
  const clip = <T,>(xs: T[]) => (xs.length > cap ? xs.slice(0, cap - 1) : xs);

  const tags: Tag[] = useMemo(() => {
    const channelTag = (c: ChannelNode): Tag => {
      const last = c.videos[0]?.publishedAt ?? c.lastVideo?.publishedAt ?? null;
      const shorts = c.week.filter((v) => v.isShort).length;
      const first = c.subs[0]!;
      return {
        key: `ch:${c.channelId}`,
        side: 'left',
        label: c.name,
        icon: MonitorPlay,
        color: 'var(--c-yt)',
        tone: c.tone,
        value: last ? since(last) : '—',
        sub: `${plural(c.week.length, 'vidéo')} en 7 j · ${plural(c.webhookIds.length, 'salon')}`,
        links: c.webhookIds.map((id) => `sl:${id}`),
        enabled: c.enabled,
        error: !!c.error,
        recent: recent(c.lastNotifiedAt),
        body: (
          <>
            <div className="grid grid-cols-3 gap-2">
              <HudStat
                label="7 jours"
                value={c.feedKnown ? c.week.length : '—'}
                color="var(--c-yt)"
              />
              <HudStat label="Shorts" value={c.feedKnown ? shorts : '—'} />
              <HudStat label="Salons" value={c.webhookIds.length} />
            </div>
            {c.lastVideo && (
              <p className="mt-2 text-[12px] text-muted">
                Dernière vidéo :{' '}
                <a
                  href={c.lastVideo.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-text hover:text-hud"
                >
                  {c.lastVideo.title}
                </a>{' '}
                ({since(c.lastVideo.publishedAt)}).
              </p>
            )}
            <ul className="mt-2.5 space-y-1 border-t border-line-soft pt-2 text-[12px]">
              {c.subs.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <Hash size={11} className="shrink-0 text-discord" />
                  <span className="min-w-0 truncate text-text/85">
                    {salonName(webhookIdOf(s.webhookUrl))}
                  </span>
                  <span
                    className={cx(
                      'ml-auto shrink-0',
                      s.lastError ? 'text-bad' : s.enabled ? 'text-muted' : 'text-faint',
                    )}
                  >
                    {s.lastError
                      ? 'erreur'
                      : s.enabled
                        ? `notifié ${since(s.lastNotifiedAt)}`
                        : 'en pause'}
                  </span>
                </li>
              ))}
            </ul>
            {c.error && <p className="mt-2 text-[12px] text-bad">{c.error}</p>}
            <p className="mt-2 text-[11px] text-faint">
              Vérifiée {since(c.lastCheckedAt)}.{' '}
              {c.subs.some((s) => !s.includeShorts) && 'Shorts exclus sur au moins un salon.'}
            </p>
            <div className="mt-3 flex gap-4">
              <Link
                to={`/abonnements#abonnement-${first.id}`}
                className="label hover:text-hud"
                style={{ color: 'var(--c-yt)' }}
              >
                gérer →
              </Link>
              <a href={c.url} target="_blank" rel="noreferrer" className="label hover:text-hud">
                youtube ↗
              </a>
            </div>
          </>
        ),
      };
    };

    const salonTag = (s: SalonNode): Tag => {
      const link = salonLink(s.state);
      const d = s.lastDelivery;
      return {
        key: `sl:${s.webhookId}`,
        side: 'right',
        label: salonLabel(s),
        icon: Hash,
        color: 'var(--c-discord)',
        tone: s.tone,
        value: plural(s.channelIds.length, 'chaîne'),
        sub:
          s.state?.status === 'missing'
            ? 'webhook introuvable'
            : s.lastNotifiedAt
              ? `notifié ${since(s.lastNotifiedAt)}`
              : 'aucune notification',
        links: s.channelIds.map((id) => `ch:${id}`),
        enabled: s.enabled,
        error: s.tone === 'bad',
        recent: recent(s.lastNotifiedAt),
        body: (
          <>
            <div className="grid grid-cols-3 gap-2">
              <HudStat label="Chaînes" value={s.channelIds.length} color="var(--c-discord)" />
              <HudStat
                label="Webhook"
                value={
                  !s.state
                    ? '…'
                    : s.state.status === 'ok'
                      ? 'OK'
                      : s.state.status === 'missing'
                        ? 'Absent'
                        : 'Erreur'
                }
                color={
                  !s.state ? undefined : s.state.status === 'ok' ? 'var(--good)' : 'var(--bad)'
                }
              />
              <HudStat
                label="Latence"
                value={s.state?.latencyMs != null ? `${fmt(s.state.latencyMs)} ms` : '—'}
              />
            </div>
            {s.state?.guildId && (
              <p className="num mt-2 text-[11px] text-faint">
                serveur …{s.state.guildId.slice(-6)} · salon …{s.state.channelId?.slice(-6)}
              </p>
            )}
            <ul className="mt-2.5 space-y-1 border-t border-line-soft pt-2 text-[12px]">
              {s.channelIds.map((id) => (
                <li key={id} className="flex items-center gap-2">
                  <MonitorPlay size={11} className="shrink-0 text-yt" />
                  <span className="min-w-0 truncate text-text/85">{channelName(id)}</span>
                </li>
              ))}
            </ul>
            {d && (
              <p className="mt-2 text-[12px] text-muted">
                Dernier envoi {since(d.at)}
                {d.kind === 'test' && ' (test)'} :{' '}
                {d.ok ? (
                  <span className="text-good">réussi</span>
                ) : (
                  <span className="text-bad">échoué</span>
                )}
                {d.videoTitle && <> · « {d.videoTitle} »</>}
              </p>
            )}
            {(s.state?.error || s.error) && (
              <p className="mt-2 text-[12px] text-bad">{s.error ?? s.state?.error}</p>
            )}
            {s.state && (
              <p className="mt-2 text-[11px] text-faint">
                Webhook relu {since(s.state.checkedAt)} (au plus tous les quarts d’heure).
              </p>
            )}
            {link && (
              <a
                href={link}
                target="_blank"
                rel="noreferrer"
                className="label mt-3 inline-block hover:text-hud"
                style={{ color: 'var(--c-discord)' }}
              >
                ouvrir dans discord ↗
              </a>
            )}
          </>
        ),
      };
    };

    const more = (n: number, side: 'left' | 'right'): Tag => ({
      key: `more:${side}`,
      side,
      label: side === 'left' ? 'Autres chaînes' : 'Autres salons',
      icon: side === 'left' ? MonitorPlay : Hash,
      color: side === 'left' ? 'var(--c-yt)' : 'var(--c-discord)',
      tone: 'none',
      value: `+ ${n}`,
      sub: 'voir les abonnements',
      links: [],
      enabled: true,
      error: false,
      recent: false,
      more: n,
      body: null,
    });

    const left = clip(channels).map(channelTag);
    if (left.length < channels.length) left.push(more(channels.length - left.length, 'left'));
    const right = clip(salons).map(salonTag);
    if (right.length < salons.length) right.push(more(salons.length - right.length, 'right'));

    const runs = activity?.runs ?? [];
    const sent = runs.reduce((n, r) => n + r.notified, 0);
    const failed = runs.filter((r) => r.errors > 0).length;
    const core: Tag = {
      key: 'core',
      side: 'center',
      label: 'Cœur du bot',
      icon: Bot,
      color: 'var(--hud)',
      tone: !status
        ? 'bad'
        : activity?.youtube.lastError &&
            time(activity.youtube.lastErrorAt) > time(activity.youtube.lastOkAt)
          ? 'warn'
          : 'good',
      value: status
        ? status.running
          ? 'en cours'
          : status.nextRunAt
            ? countdown(time(status.nextRunAt) - now)
            : '—'
        : 'hors ligne',
      sub: `/ ${interval} min`,
      links: [],
      enabled: true,
      error: !status,
      recent: false,
      body: status ? (
        <>
          <div className="grid grid-cols-3 gap-2">
            <HudStat
              label="Dernier"
              value={status.lastRunAt ? since(status.lastRunAt).replace('il y a ', '') : '—'}
              color="var(--hud)"
            />
            <HudStat
              label="Prochain"
              value={
                status.running
                  ? 'en cours'
                  : status.nextRunAt
                    ? countdown(time(status.nextRunAt) - now)
                    : '—'
              }
            />
            <HudStat label="Intervalle" value={`${interval} min`} />
          </div>
          <p className="mt-2 text-[12px] text-muted">
            {plural(runs.length, 'passage')} depuis le démarrage du serveur (
            {since(activity?.startedAt)}), {plural(sent, 'notification')} relayée
            {sent > 1 ? 's' : ''}, {plural(failed, 'passage')} avec erreur.
          </p>
          <p className="mt-1 text-[12px] text-muted">
            YouTube :{' '}
            {activity?.youtube.avgLatencyMs != null
              ? `${fmt(activity.youtube.avgLatencyMs)} ms par flux`
              : 'pas encore lu'}{' '}
            · Discord :{' '}
            {activity?.discord.avgLatencyMs != null
              ? `${fmt(activity.discord.avgLatencyMs)} ms par envoi`
              : 'aucun envoi'}
            .
          </p>
          <p className="mt-2 text-[11px] text-faint">
            Anneau du milieu : les derniers passages (cyan vif = au moins une notification, rouge =
            erreur). Cadran extérieur : les vidéos des 7 derniers jours, maintenant en haut.
          </p>
          <Link
            to="/journal"
            className="label mt-3 inline-block hover:text-hud"
            style={{ color: 'var(--hud)' }}
          >
            journal →
          </Link>
        </>
      ) : (
        <p className="text-[12px] text-muted">
          Le serveur ne répond pas : impossible de lire l’état du bot.
        </p>
      ),
    };
    return [...left, ...right, core];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relay, activity, status, now, cap]);

  // survol, sélection au clic, et ouverture depuis l'extérieur (« En bref »)
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const frame = useDismiss<HTMLDivElement>(pinned !== null, () => setPinned(null));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPinned(pin ? pin.key : null);
  }, [pin]);
  useEffect(() => {
    onPin?.(pinned);
  }, [pinned, onPin]);
  const activeKey = pinned ?? focus ?? null;
  const active = tags.find((t) => t.key === activeKey && !t.more) ?? null;
  const lit = active ?? tags.find((t) => t.key === hover) ?? null;
  const isLit = (key: string) =>
    !lit || lit.key === key || lit.links.includes(key) || lit.key === 'core';

  // positions des étiquettes (centre vertical) et des traits
  const place = (side: 'left' | 'right') => {
    const xs = tags.filter((t) => t.side === side);
    const step = Math.min(TAG_H + 22, (H - 60) / Math.max(1, xs.length));
    const top = cyp - (step * xs.length) / 2;
    return xs.map((t, i) => ({ t, y: top + step * (i + 0.5) }));
  };
  const placed = mobile || !W ? [] : [...place('left'), ...place('right')];
  const lineOf = (t: Tag, y: number) => {
    const x0 = t.side === 'left' ? 12 + TAG_W : W - 12 - TAG_W;
    const ex = x0 + (t.side === 'left' ? 18 : -18);
    const a = Math.atan2(y - cyp, ex - cxp);
    return { x0, ex, y, dot: [cxp + (R + 6) * Math.cos(a), cyp + (R + 6) * Math.sin(a)] as const };
  };

  // cadran des 7 jours : maintenant en haut, le passé dans le sens des aiguilles d'une montre
  const angOf = (t: number) => -Math.PI / 2 + ((now - t) / WEEK) * 2 * Math.PI;
  const pt = (a: number, r: number) => [cxp + r * Math.cos(a), cyp + r * Math.sin(a)] as const;
  const midnights = useMemo(() => {
    const out: number[] = [];
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      out.push(d.getTime());
      d.setDate(d.getDate() - 1);
    }
    return out;
  }, [now]);

  const runs = (activity?.runs ?? []).slice(-48);
  const SLOTS = 48;
  const progress = status ? cycleProgress(status.lastRunAt, status.nextRunAt, interval, now) : null;
  const rRun = R * 0.7;
  const rCount = R * 0.58;
  const rIn = R * 0.5;

  const arc = (r: number, a0: number, a1: number) => {
    const [x0, y0] = pt(a0, r);
    const [x1, y1] = pt(a1, r);
    return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`;
  };

  const popStyle = (t: Tag): React.CSSProperties => {
    if (mobile) return {};
    if (t.side === 'center')
      return { left: Math.max(8, cxp - 160), top: Math.max(8, cyp - R * 0.35), width: 320 };
    const p = placed.find((x) => x.t.key === t.key);
    const y = p?.y ?? cyp;
    return {
      ...(t.side === 'left' ? { left: 12 } : { right: 12 }),
      width: 310,
      ...(y > H / 2
        ? { bottom: Math.max(8, H - y - TAG_H / 2) }
        : { top: Math.max(8, y - TAG_H / 2) }),
    };
  };

  const tagButton = (t: Tag, y?: number) => {
    const on = lit?.key === t.key || (!!lit && lit.links.includes(t.key));
    const content = (
      <>
        <div
          className={cx(
            'flex items-center gap-1.5',
            !mobile && t.side === 'right' && 'flex-row-reverse',
          )}
        >
          <t.icon size={12} style={{ color: t.color }} className="shrink-0" />
          <span
            className="label min-w-0 truncate !text-[9px] !tracking-[0.12em]"
            style={{ color: t.color }}
          >
            {t.label}
          </span>
          <span className={!mobile && t.side === 'right' ? 'mr-auto' : 'ml-auto'}>
            <StatusDot tone={t.tone} size={6} />
          </span>
        </div>
        <div className="num truncate text-[16px] font-semibold leading-tight">{t.value}</div>
        {t.sub && <div className="truncate text-[10.5px] text-muted">{t.sub}</div>}
      </>
    );
    const cls = cx(
      'hud-tag block rounded-md px-2.5 py-1.5 transition-opacity duration-300',
      lit && !on && 'opacity-25',
      !t.enabled && 'opacity-60',
      mobile
        ? 'w-full text-left'
        : cx(
            'absolute z-10 -translate-y-1/2',
            t.side === 'left' ? 'left-3 text-left' : 'right-3 text-right',
          ),
    );
    const style = { ...(mobile ? {} : { top: y, width: TAG_W }), ['--c' as string]: t.color };
    if (t.more) {
      return (
        <Link key={t.key} to="/abonnements" className={cls} style={style} data-on={false}>
          {content}
        </Link>
      );
    }
    return (
      <button
        key={t.key}
        type="button"
        aria-expanded={activeKey === t.key}
        onMouseEnter={() => setHover(t.key)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(t.key)}
        onBlur={() => setHover(null)}
        onClick={() => setPinned((k) => (k === t.key ? null : t.key))}
        className={cls}
        style={style}
        data-on={on}
      >
        {content}
      </button>
    );
  };

  const coreTag = tags.find((t) => t.key === 'core')!;
  const coreOn = lit?.key === 'core';

  return (
    <div ref={frame} className="relative h-full">
      <div
        ref={box}
        className={cx(
          'relative select-none',
          mobile ? 'h-auto' : 'h-[640px] lg:h-full lg:min-h-[640px]',
        )}
        style={mobile ? { height: H } : undefined}
      >
        <div className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(var(--line-soft)_1px,transparent_1px),linear-gradient(90deg,var(--line-soft)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden">
          <div className="scanline h-24 w-full" />
        </div>
        <div className="label absolute left-4 top-3 z-10 !text-hud/80">Scan du relais</div>
        {!mobile && W > 0 && (
          <>
            <div
              className="label absolute left-4 top-8 z-10 !text-[9px]"
              style={{ color: 'var(--c-yt)' }}
            >
              ◂ chaînes youtube
            </div>
            <div
              className="label absolute right-4 top-3 z-10 !text-[9px]"
              style={{ color: 'var(--c-discord)' }}
            >
              salons discord ▸
            </div>
          </>
        )}

        {W > 0 && (
          <svg
            className="absolute inset-0 h-full w-full overflow-visible"
            role="img"
            aria-label={`Relais : ${plural(channels.length, 'chaîne')} vers ${plural(salons.length, 'salon')}`}
          >
            <defs>
              <radialGradient id="core-glow">
                <stop offset="0%" stopColor="var(--hud)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--hud)" stopOpacity={0} />
              </radialGradient>
            </defs>

            {/* traits vers les étiquettes : ils visent le cœur et passent sous le cadran */}
            {placed.map(({ t, y }) => {
              if (t.more) return null;
              const l = lineOf(t, y);
              const on = !!lit && (lit.key === t.key || lit.links.includes(t.key));
              const color = t.error ? 'var(--bad)' : t.color;
              return (
                <polyline
                  key={t.key}
                  points={`${l.x0},${y} ${l.ex},${y} ${cxp},${cyp}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={on ? 1.5 : 1}
                  strokeDasharray={!t.enabled ? '1 4' : on || t.recent ? '4 4' : undefined}
                  className={cx('pointer-events-none', t.enabled && (on || t.recent) && 'dash')}
                  opacity={on ? 1 : isLit(t.key) ? (t.enabled ? 0.55 : 0.3) : 0.12}
                />
              );
            })}

            {/* paquets : une vidéo relayée ces dernières 24 h circule de la chaîne vers le cœur, puis du cœur vers le salon */}
            {placed.map(({ t, y }, i) => {
              if (!t.recent || t.more || !t.enabled) return null;
              const l = lineOf(t, y);
              const path =
                t.side === 'left'
                  ? `M${l.x0},${y} L${l.ex},${y} L${cxp},${cyp}`
                  : `M${cxp},${cyp} L${l.ex},${y} L${l.x0},${y}`;
              return (
                <circle
                  key={`p-${t.key}`}
                  r={3}
                  fill={t.color}
                  opacity={isLit(t.key) ? 0.95 : 0.2}
                  style={{ filter: `drop-shadow(0 0 4px ${t.color})` }}
                >
                  <animateMotion
                    dur="2.6s"
                    repeatCount="indefinite"
                    begin={`${(i % 5) * 0.5}s`}
                    path={path}
                  />
                </circle>
              );
            })}

            {/* le cœur : fond opaque (les traits passent dessous), halo */}
            <circle cx={cxp} cy={cyp} r={R + 6} fill="var(--panel)" />
            <circle
              cx={cxp}
              cy={cyp}
              r={R * 1.3}
              fill="url(#core-glow)"
              className="pointer-events-none"
            />

            {/* cadran des 7 jours : jours, vidéos publiées */}
            <circle
              cx={cxp}
              cy={cyp}
              r={R}
              fill="none"
              stroke="var(--hud)"
              strokeWidth={0.8}
              opacity={0.55}
            />
            <circle
              cx={cxp}
              cy={cyp}
              r={R * 0.78}
              fill="none"
              stroke="var(--hud)"
              strokeWidth={0.6}
              opacity={0.3}
            />
            {midnights.map((m, i) => {
              const a = angOf(m);
              const [x1, y1] = pt(a, R * 0.78);
              const [x2, y2] = pt(a, R + 6);
              const mid = angOf(Math.max(m, now - WEEK) + Math.min(DAY, now - m) / 2);
              const [tx, ty] = pt(mid, R + 16);
              const label =
                i === 0 ? 'auj.' : new Date(m).toLocaleDateString('fr-FR', { weekday: 'short' });
              return (
                <g key={m}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="var(--hud)"
                    strokeWidth={0.8}
                    opacity={0.45}
                  />
                  {(!mobile || i % 2 === 0) && (
                    <text
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="num"
                      fill="var(--muted)"
                      fontSize={9.5}
                    >
                      {label}
                    </text>
                  )}
                </g>
              );
            })}
            {/* maintenant */}
            <path
              d={`M${cxp - 5},${cyp - R - 12} L${cxp + 5},${cyp - R - 12} L${cxp},${cyp - R - 4} Z`}
              fill="var(--text)"
              opacity={0.8}
            />
            {channels.map((c, ci) =>
              c.week.map((v) => {
                const a = angOf(time(v.publishedAt));
                const r = R * (0.84 + (ci % 3) * 0.055);
                const [x1, y1] = pt(a, r - 4);
                const [x2, y2] = pt(a, r + 4);
                const color = v.isShort ? 'var(--c-short)' : 'var(--c-yt)';
                const on = isLit(`ch:${c.channelId}`);
                return (
                  <line
                    key={`${c.channelId}-${v.id}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={color}
                    strokeWidth={3}
                    strokeLinecap="round"
                    opacity={on ? 0.95 : 0.15}
                    style={{
                      transition: 'opacity .3s',
                      filter: on && lit ? `drop-shadow(0 0 4px ${color})` : undefined,
                    }}
                  >
                    <title>{`${c.name} · ${v.title}${v.isShort ? ' (Short)' : ''} · ${since(v.publishedAt)}`}</title>
                  </line>
                );
              }),
            )}

            {/* anneau des passages : le plus récent en haut, en remontant le temps dans le sens des aiguilles d'une montre */}
            <circle
              cx={cxp}
              cy={cyp}
              r={rRun}
              fill="none"
              stroke="var(--line-soft)"
              strokeWidth={R * 0.07}
            />
            {runs.map((r, i) => {
              const k = runs.length - 1 - i;
              const a0 = -Math.PI / 2 + (k / SLOTS) * 2 * Math.PI + 0.02;
              const a1 = -Math.PI / 2 + ((k + 1) / SLOTS) * 2 * Math.PI - 0.02;
              const color =
                r.errors > 0 ? 'var(--bad)' : r.notified > 0 ? 'var(--hud)' : 'var(--hud)';
              return (
                <path
                  key={r.at}
                  d={arc(rRun, a0, a1)}
                  fill="none"
                  stroke={color}
                  strokeWidth={R * 0.07}
                  opacity={r.errors > 0 || r.notified > 0 ? 0.95 : 0.3}
                >
                  <title>{`${new Date(r.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · ${r.checked} vérifié(s), ${r.notified} notifié(s), ${r.errors} erreur(s)`}</title>
                </path>
              );
            })}

            {/* compte à rebours jusqu'au prochain passage */}
            <circle
              cx={cxp}
              cy={cyp}
              r={rCount}
              fill="none"
              stroke="var(--line)"
              strokeWidth={2.5}
              opacity={0.7}
            />
            {status?.running ? (
              <circle
                cx={cxp}
                cy={cyp}
                r={rCount}
                fill="none"
                stroke="var(--hud)"
                strokeWidth={2.5}
                className="pulse"
              />
            ) : (
              progress !== null &&
              progress > 0.001 && (
                <path
                  d={arc(
                    rCount,
                    -Math.PI / 2,
                    -Math.PI / 2 + Math.min(0.9999, progress) * 2 * Math.PI,
                  )}
                  fill="none"
                  stroke="var(--hud)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  style={{ filter: 'drop-shadow(0 0 4px var(--hud))' }}
                />
              )
            )}

            {/* le noyau : cliquable */}
            <g
              role="button"
              tabIndex={0}
              aria-label="Cœur du bot : détail des passages"
              className="cursor-pointer outline-none"
              onMouseEnter={() => setHover('core')}
              onMouseLeave={() => setHover(null)}
              onClick={() => setPinned((k) => (k === 'core' ? null : 'core'))}
              onKeyDown={(e) =>
                (e.key === 'Enter' || e.key === ' ') &&
                setPinned((k) => (k === 'core' ? null : 'core'))
              }
            >
              <circle
                cx={cxp}
                cy={cyp}
                r={rIn}
                fill="var(--bg)"
                stroke="var(--hud)"
                strokeWidth={coreOn ? 1.8 : 1.2}
                style={{
                  filter: 'drop-shadow(0 0 10px color-mix(in srgb, var(--hud) 50%, transparent))',
                }}
              />
              <circle
                cx={cxp}
                cy={cyp}
                r={rIn - 7}
                fill="none"
                stroke="var(--hud)"
                strokeWidth={0.6}
                strokeDasharray="1 4"
                opacity={0.6}
                className="relay-spin"
                style={{ transformOrigin: `${cxp}px ${cyp}px` }}
              />
              <text
                x={cxp}
                y={cyp - rIn * 0.34}
                textAnchor="middle"
                className="label"
                fill="var(--muted)"
                style={{ fontSize: 8.5 }}
              >
                {status?.running ? 'passage' : 'prochain'}
              </text>
              <text
                x={cxp}
                y={cyp + 2}
                textAnchor="middle"
                dominantBaseline="middle"
                className="num glow"
                fill={status ? 'var(--text)' : 'var(--bad)'}
                fontSize={Math.max(15, rIn * (status ? 0.4 : 0.26))}
                fontWeight={600}
              >
                {loading ? '…' : coreTag.value}
              </text>
              <text
                x={cxp}
                y={cyp + rIn * 0.42}
                textAnchor="middle"
                className="label"
                fill="var(--muted)"
                style={{ fontSize: 8.5 }}
              >
                {coreTag.sub}
              </text>
            </g>

            {/* points d'entrée des traits, sur le bord du cadran */}
            {placed.map(({ t, y }) => {
              if (t.more) return null;
              const l = lineOf(t, y);
              const on = !!lit && (lit.key === t.key || lit.links.includes(t.key));
              const color = t.error ? 'var(--bad)' : t.color;
              return (
                <g
                  key={`d-${t.key}`}
                  opacity={on ? 1 : isLit(t.key) ? 0.65 : 0.15}
                  className="pointer-events-none"
                >
                  {t.recent && (
                    <circle
                      cx={l.dot[0]}
                      cy={l.dot[1]}
                      r={on ? 7 : 5}
                      fill={color}
                      className="ping"
                      opacity={0.45}
                    />
                  )}
                  <circle cx={l.dot[0]} cy={l.dot[1]} r={on ? 3.5 : 2.5} fill={color} />
                </g>
              );
            })}
          </svg>
        )}

        {!loading && channels.length === 0 && (
          <div className="absolute inset-x-0 bottom-6 z-10 text-center text-sm text-muted">
            Aucune chaîne suivie.{' '}
            <Link to="/abonnements" className="text-hud hover:underline">
              Ajouter une chaîne →
            </Link>
          </div>
        )}

        {!mobile && placed.map(({ t, y }) => tagButton(t, y))}

        {active && !mobile && (
          <HudPop
            key={active.key}
            title={active.label}
            color={active.color}
            tone={active.tone}
            icon={active.icon}
            onClose={pinned ? () => setPinned(null) : undefined}
            className="absolute"
            style={popStyle(active)}
          >
            {active.body}
          </HudPop>
        )}
      </div>

      {mobile && (
        <div className="space-y-2 p-3 pt-0">
          <div className="grid grid-cols-2 gap-2">
            {[coreTag, ...tags.filter((t) => t.key !== 'core')].map((t) => tagButton(t))}
          </div>
          {active && (
            <HudPop
              key={active.key}
              title={active.label}
              color={active.color}
              tone={active.tone}
              icon={active.icon}
              onClose={() => setPinned(null)}
              className="relative w-full"
            >
              {active.body}
            </HudPop>
          )}
        </div>
      )}
    </div>
  );
}
