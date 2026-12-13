import type {
  NotificationContext,
  NotificationGateway,
  NotificationPayload,
} from '../../domain/notification/repositories/NotificationGateway.js';
import type { ChannelFeed } from '../../domain/youtube/entities/Channel.js';
import type { YoutubeGateway } from '../../domain/youtube/repositories/YoutubeGateway.js';
import type { ChannelReference } from '../../domain/youtube/services/parseChannelReference.js';
import { errorMessage } from '../../shared/errors.js';

/** Un passage du poller. */
export interface RunRecord {
  at: string;
  durationMs: number;
  checked: number;
  notified: number;
  errors: number;
}

/** Un envoi vers un webhook Discord (notification du poller ou bouton « Tester »). */
export interface DeliveryRecord {
  at: string;
  kind: 'notification' | 'test';
  /** Identifiant numérique du webhook (jamais le jeton). */
  webhookId: string | null;
  ok: boolean;
  latencyMs: number;
  error: string | null;
  subscriptionId: string | null;
  channelName: string | null;
  videoTitle: string | null;
  videoUrl: string | null;
}

/** Derniers appels à un service externe, depuis le démarrage. */
export interface ServiceHealth {
  lastOkAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  okCount: number;
  errorCount: number;
  /** Durée moyenne des appels réussis (ms). */
  avgLatencyMs: number | null;
  lastLatencyMs: number | null;
}

/** Les vidéos du dernier flux lu pour une chaîne (15 max, de la plus récente à la plus ancienne). */
export interface FeedSnapshot {
  fetchedAt: string;
  videos: { id: string; title: string; url: string; publishedAt: string; isShort: boolean }[];
}

export interface ActivitySnapshot {
  startedAt: string;
  runs: RunRecord[];
  deliveries: DeliveryRecord[];
  youtube: ServiceHealth;
  discord: ServiceHealth;
  feeds: Record<string, FeedSnapshot>;
}

const MAX_RUNS = 288; // 24 h à 5 min
const MAX_DELIVERIES = 100;

export function webhookIdOf(url: string): string | null {
  return url.match(/\/webhooks\/(\d+)\//)?.[1] ?? null;
}

class HealthCounter {
  private lastOkAt: Date | null = null;
  private lastErrorAt: Date | null = null;
  private lastError: string | null = null;
  private okCount = 0;
  private errorCount = 0;
  private latencySum = 0;
  private lastLatencyMs: number | null = null;

  ok(latencyMs: number, at = new Date()): void {
    this.lastOkAt = at;
    this.okCount++;
    this.latencySum += latencyMs;
    this.lastLatencyMs = latencyMs;
  }

  fail(error: string, at = new Date()): void {
    this.lastErrorAt = at;
    this.lastError = error;
    this.errorCount++;
  }

  snapshot(): ServiceHealth {
    return {
      lastOkAt: this.lastOkAt?.toISOString() ?? null,
      lastErrorAt: this.lastErrorAt?.toISOString() ?? null,
      lastError: this.lastError,
      okCount: this.okCount,
      errorCount: this.errorCount,
      avgLatencyMs: this.okCount > 0 ? Math.round(this.latencySum / this.okCount) : null,
      lastLatencyMs: this.lastLatencyMs,
    };
  }
}

/**
 * Journal d'activité en mémoire (remis à zéro au redémarrage) : passages du poller, appels YouTube,
 * envois Discord. Il observe sans rien changer : les passerelles décorées se comportent comme l'originale.
 */
export class ActivityLog {
  private readonly startedAt = new Date();
  private readonly runs: RunRecord[] = [];
  private readonly deliveries: DeliveryRecord[] = [];
  private readonly feeds = new Map<string, FeedSnapshot>();
  private readonly youtube = new HealthCounter();
  private readonly discord = new HealthCounter();

  recordRun(run: RunRecord): void {
    this.runs.push(run);
    if (this.runs.length > MAX_RUNS) this.runs.splice(0, this.runs.length - MAX_RUNS);
  }

  /** Décore la passerelle YouTube : chaque lecture de flux est comptée et gardée. */
  youtubeGateway(inner: YoutubeGateway): YoutubeGateway {
    return {
      resolveChannelId: (reference: ChannelReference) => inner.resolveChannelId(reference),
      getChannelFeed: async (channelId: string): Promise<ChannelFeed> => {
        const start = performance.now();
        try {
          const feed = await inner.getChannelFeed(channelId);
          this.youtube.ok(Math.round(performance.now() - start));
          this.feeds.set(channelId, {
            fetchedAt: new Date().toISOString(),
            videos: feed.videos.map((v) => ({
              id: v.id,
              title: v.title,
              url: v.url,
              publishedAt: v.publishedAt.toISOString(),
              isShort: v.isShort,
            })),
          });
          return feed;
        } catch (error) {
          this.youtube.fail(errorMessage(error));
          throw error;
        }
      },
    };
  }

  /** Décore la passerelle Discord : chaque envoi est chronométré et journalisé. */
  notificationGateway(
    inner: NotificationGateway,
    kind: DeliveryRecord['kind'],
  ): NotificationGateway {
    return {
      send: async (
        webhookUrl: string,
        payload: NotificationPayload,
        context?: NotificationContext,
      ): Promise<void> => {
        const start = performance.now();
        const base = {
          kind,
          webhookId: webhookIdOf(webhookUrl),
          subscriptionId: context?.subscriptionId ?? null,
          channelName: context?.channelName ?? null,
          videoTitle: context?.videoTitle ?? null,
          videoUrl: context?.videoUrl ?? null,
        };
        try {
          await inner.send(webhookUrl, payload, context);
          const latencyMs = Math.round(performance.now() - start);
          this.discord.ok(latencyMs);
          this.pushDelivery({
            ...base,
            at: new Date().toISOString(),
            ok: true,
            latencyMs,
            error: null,
          });
        } catch (error) {
          const latencyMs = Math.round(performance.now() - start);
          this.discord.fail(errorMessage(error));
          this.pushDelivery({
            ...base,
            at: new Date().toISOString(),
            ok: false,
            latencyMs,
            error: errorMessage(error),
          });
          throw error;
        }
      },
    };
  }

  snapshot(): ActivitySnapshot {
    return {
      startedAt: this.startedAt.toISOString(),
      runs: [...this.runs],
      deliveries: [...this.deliveries].reverse(),
      youtube: this.youtube.snapshot(),
      discord: this.discord.snapshot(),
      feeds: Object.fromEntries(this.feeds),
    };
  }

  private pushDelivery(record: DeliveryRecord): void {
    this.deliveries.push(record);
    if (this.deliveries.length > MAX_DELIVERIES) {
      this.deliveries.splice(0, this.deliveries.length - MAX_DELIVERIES);
    }
  }
}
