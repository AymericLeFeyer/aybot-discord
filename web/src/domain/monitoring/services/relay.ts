import type {
  Activity,
  DeliveryRecord,
  FeedVideo,
  WebhookState,
} from '@/domain/monitoring/entities/Activity';
import type { Subscription, VideoSnapshot } from '@/domain/subscription/entities/Subscription';

/** État d'un sujet, comme les pastilles HUD : vert, normal, à surveiller, alerte, sans donnée. */
export type Tone = 'good' | 'ok' | 'warn' | 'bad' | 'none';

export const DAY = 86_400_000;
export const WEEK = 7 * DAY;

/** Une chaîne YouTube suivie (un ou plusieurs abonnements vers des salons Discord). */
export interface ChannelNode {
  channelId: string;
  name: string;
  url: string;
  subs: Subscription[];
  /** Au moins un abonnement actif. */
  enabled: boolean;
  /** Première erreur d'un abonnement actif. */
  error: string | null;
  lastVideo: VideoSnapshot | null;
  /** Dernier flux lu par le serveur depuis son démarrage (vide sinon). */
  videos: FeedVideo[];
  feedKnown: boolean;
  /** Vidéos publiées ces 7 derniers jours (d'après le flux). */
  week: FeedVideo[];
  lastCheckedAt: string | null;
  lastNotifiedAt: string | null;
  webhookIds: string[];
  tone: Tone;
}

/** Un salon Discord, vu à travers son webhook. */
export interface SalonNode {
  webhookId: string;
  state: WebhookState | null;
  subs: Subscription[];
  channelIds: string[];
  enabled: boolean;
  /** Erreur d'envoi Discord d'un abonnement actif. */
  error: string | null;
  lastNotifiedAt: string | null;
  lastDelivery: DeliveryRecord | null;
  tone: Tone;
}

export interface Relay {
  channels: ChannelNode[];
  salons: SalonNode[];
}

export function webhookIdOf(url: string): string {
  return url.match(/\/webhooks\/(\d+)\//)?.[1] ?? url;
}

function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
}

const time = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : 0);
const latest = (xs: (string | null)[]) =>
  xs.reduce<string | null>((a, b) => (time(b) > time(a) ? b : a), null);

/** Libellé d'un salon : le nom du webhook dans Discord, sinon la fin de son identifiant. */
export function salonLabel(salon: Pick<SalonNode, 'webhookId' | 'state'>): string {
  return salon.state?.name?.trim() || `Webhook …${salon.webhookId.slice(-4)}`;
}

/** Lien vers le salon dans Discord, quand le serveur a pu lire le webhook. */
export function salonLink(state: WebhookState | null): string | null {
  return state?.guildId && state.channelId
    ? `https://discord.com/channels/${state.guildId}/${state.channelId}`
    : null;
}

/** Les chaînes à gauche, les salons à droite, et ce qui les relie. */
export function buildRelay(
  subscriptions: Subscription[],
  activity: Activity | undefined,
  webhooks: WebhookState[] | undefined,
  intervalMinutes: number,
  now: number,
): Relay {
  const byChannel = groupBy(subscriptions, (s) => s.channelId);
  const channels: ChannelNode[] = [...byChannel].map(([channelId, subs]) => {
    const active = subs.filter((s) => s.enabled);
    const feed = activity?.feeds[channelId];
    const videos = feed?.videos ?? [];
    const lastVideo =
      subs
        .map((s) => s.lastVideo)
        .filter((v): v is VideoSnapshot => v !== null)
        .sort((a, b) => time(b.publishedAt) - time(a.publishedAt))[0] ?? null;
    const node: ChannelNode = {
      channelId,
      name: subs[0]!.channelName,
      url: `https://www.youtube.com/channel/${channelId}`,
      subs,
      enabled: active.length > 0,
      error: active.find((s) => s.lastError)?.lastError ?? null,
      lastVideo,
      videos,
      feedKnown: !!feed,
      week: videos.filter((v) => now - time(v.publishedAt) < WEEK),
      lastCheckedAt: latest(subs.map((s) => s.lastCheckedAt)),
      lastNotifiedAt: latest(subs.map((s) => s.lastNotifiedAt)),
      webhookIds: [...new Set(subs.map((s) => webhookIdOf(s.webhookUrl)))],
      tone: 'none',
    };
    node.tone = channelTone(node, intervalMinutes, now);
    return node;
  });
  // la chaîne qui a publié le plus récemment en premier
  channels.sort(
    (a, b) =>
      Number(b.enabled) - Number(a.enabled) ||
      time(b.videos[0]?.publishedAt ?? b.lastVideo?.publishedAt) -
        time(a.videos[0]?.publishedAt ?? a.lastVideo?.publishedAt),
  );

  const byWebhook = groupBy(subscriptions, (s) => webhookIdOf(s.webhookUrl));
  const salons: SalonNode[] = [...byWebhook].map(([webhookId, subs]) => {
    const active = subs.filter((s) => s.enabled);
    const node: SalonNode = {
      webhookId,
      state: webhooks?.find((w) => w.webhookId === webhookId) ?? null,
      subs,
      channelIds: [...new Set(subs.map((s) => s.channelId))],
      enabled: active.length > 0,
      error: active.find((s) => s.lastError?.startsWith('Envoi Discord'))?.lastError ?? null,
      lastNotifiedAt: latest(subs.map((s) => s.lastNotifiedAt)),
      lastDelivery: activity?.deliveries.find((d) => d.webhookId === webhookId) ?? null,
      tone: 'none',
    };
    node.tone = salonTone(node);
    return node;
  });
  salons.sort(
    (a, b) =>
      Number(b.enabled) - Number(a.enabled) ||
      b.channelIds.length - a.channelIds.length ||
      time(b.lastNotifiedAt) - time(a.lastNotifiedAt),
  );
  return { channels, salons };
}

function channelTone(c: ChannelNode, intervalMinutes: number, now: number): Tone {
  if (!c.enabled) return 'none';
  if (c.error) return 'bad';
  if (c.lastCheckedAt && now - time(c.lastCheckedAt) > 3 * intervalMinutes * 60_000) return 'warn';
  return c.week.length > 0 ? 'good' : 'ok';
}

function salonTone(s: SalonNode): Tone {
  if (s.state?.status === 'missing' || s.error) return 'bad';
  if (!s.enabled) return 'none';
  if (s.state?.status === 'error') return 'warn';
  return s.state?.status === 'ok' ? 'good' : 'ok';
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Fiabilité : part des abonnements actifs sans erreur, dont le webhook répond. */
export function reliability(subscriptions: Subscription[], webhooks: WebhookState[] | undefined) {
  const active = subscriptions.filter((s) => s.enabled);
  const broken = (s: Subscription) => {
    const state = webhooks?.find((w) => w.webhookId === webhookIdOf(s.webhookUrl));
    return !!s.lastError || state?.status === 'missing' || state?.status === 'error';
  };
  const healthy = active.filter((s) => !broken(s)).length;
  return {
    active: active.length,
    healthy,
    errors: active.filter((s) => s.lastError).length,
    deadWebhooks: active.filter((s) => {
      const st = webhooks?.find((w) => w.webhookId === webhookIdOf(s.webhookUrl))?.status;
      return st === 'missing' || st === 'error';
    }).length,
    value: active.length ? (healthy / active.length) * 100 : null,
  };
}

/** Activité : part des chaînes actives (flux lu) qui ont publié ces 7 derniers jours. */
export function channelActivity(channels: ChannelNode[]) {
  const known = channels.filter((c) => c.enabled && c.feedKnown);
  const publishing = known.filter((c) => c.week.length > 0).length;
  return {
    known: known.length,
    publishing,
    videos: known.reduce((n, c) => n + c.week.length, 0),
    value: known.length ? (publishing / known.length) * 100 : null,
  };
}

/**
 * Réactivité : délai entre la publication d'une vidéo et son arrivée sur Discord (médiane).
 * Échantillons : les envois du journal (vidéo retrouvée dans le flux), et pour chaque abonnement
 * la dernière notification si elle suit de moins de 24 h la dernière vidéo connue.
 * 100 tant que le délai reste sous un intervalle de vérification + 10 min (le flux RSS de YouTube
 * a souvent quelques minutes de retard), 0 à 2 h et au-delà.
 */
export function reactivity(
  subscriptions: Subscription[],
  activity: Activity | undefined,
  intervalMinutes: number,
) {
  const delays: number[] = [];
  const seen = new Set<string>();
  const published = new Map<string, string>();
  for (const feed of Object.values(activity?.feeds ?? {})) {
    for (const v of feed.videos) published.set(v.url, v.publishedAt);
  }
  for (const d of activity?.deliveries ?? []) {
    if (d.kind !== 'notification' || !d.ok || !d.videoUrl || !d.subscriptionId) continue;
    const at = published.get(d.videoUrl);
    if (!at) continue;
    delays.push(time(d.at) - time(at));
    seen.add(`${d.subscriptionId}|${d.videoUrl}`);
  }
  for (const s of subscriptions) {
    if (!s.lastNotifiedAt || !s.lastVideo || seen.has(`${s.id}|${s.lastVideo.url}`)) continue;
    const delay = time(s.lastNotifiedAt) - time(s.lastVideo.publishedAt);
    if (delay >= 0 && delay < DAY) delays.push(delay);
  }
  const med = median(delays);
  const good = (intervalMinutes + 10) * 60_000;
  const bad = 2 * 3600_000;
  return {
    samples: delays.length,
    median: med,
    good,
    value: med === null ? null : clamp(100 - ((med - good) / (bad - good)) * 100),
  };
}

/** Prochain passage du poller : avancement de 0 à 1 depuis le dernier. */
export function cycleProgress(
  lastRunAt: string | null,
  nextRunAt: string | null,
  intervalMinutes: number,
  now: number,
): number | null {
  if (!nextRunAt) return null;
  const end = time(nextRunAt);
  const start = lastRunAt
    ? Math.max(time(lastRunAt), end - intervalMinutes * 60_000)
    : end - intervalMinutes * 60_000;
  return Math.max(0, Math.min(1, (now - start) / Math.max(1, end - start)));
}
