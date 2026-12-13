import { errorMessage } from '../../shared/errors.js';
import { webhookIdOf } from './ActivityLog.js';

/** État d'un webhook Discord, lu par un GET (sans rien envoyer dans le salon). */
export interface WebhookState {
  webhookId: string;
  status: 'ok' | 'missing' | 'error';
  /** Nom donné au webhook dans Discord. */
  name: string | null;
  guildId: string | null;
  channelId: string | null;
  checkedAt: string;
  latencyMs: number | null;
  error: string | null;
}

const REQUEST_TIMEOUT_MS = 10_000;
const CACHE_MS = 15 * 60_000;

type Fetch = typeof fetch;

/**
 * Lit chaque webhook une fois par quart d'heure au plus : Discord renvoie son nom, son serveur et son salon
 * (GET sur l'URL du webhook, lecture seule). Un webhook supprimé répond 404 ou 401.
 */
export class DiscordWebhookProbe {
  private readonly cache = new Map<string, { state: WebhookState; at: number }>();
  private readonly pending = new Map<string, Promise<WebhookState>>();

  constructor(private readonly fetchImpl: Fetch = fetch) {}

  async probeAll(webhookUrls: string[]): Promise<WebhookState[]> {
    const unique = new Map<string, string>();
    for (const url of webhookUrls) {
      const id = webhookIdOf(url);
      if (id && !unique.has(id)) unique.set(id, url);
    }
    for (const id of this.cache.keys()) if (!unique.has(id)) this.cache.delete(id);
    return Promise.all([...unique].map(([id, url]) => this.probe(id, url)));
  }

  private probe(id: string, url: string): Promise<WebhookState> {
    const cached = this.cache.get(id);
    if (cached && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.state);
    const running = this.pending.get(id);
    if (running) return running;
    const promise = this.read(id, url).then((state) => {
      this.cache.set(id, { state, at: Date.now() });
      this.pending.delete(id);
      return state;
    });
    this.pending.set(id, promise);
    return promise;
  }

  private async read(webhookId: string, url: string): Promise<WebhookState> {
    const start = performance.now();
    const base = { webhookId, name: null, guildId: null, channelId: null };
    try {
      const response = await this.fetchImpl(url, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const latencyMs = Math.round(performance.now() - start);
      const checkedAt = new Date().toISOString();
      if (response.status === 404 || response.status === 401) {
        return {
          ...base,
          status: 'missing',
          checkedAt,
          latencyMs,
          error: 'Webhook introuvable (supprimé ou URL invalide).',
        };
      }
      if (!response.ok) {
        return {
          ...base,
          status: 'error',
          checkedAt,
          latencyMs,
          error: `Discord a répondu ${response.status}.`,
        };
      }
      const body = (await response.json()) as {
        name?: string | null;
        guild_id?: string | null;
        channel_id?: string | null;
      };
      return {
        webhookId,
        status: 'ok',
        name: body.name ?? null,
        guildId: body.guild_id ?? null,
        channelId: body.channel_id ?? null,
        checkedAt,
        latencyMs,
        error: null,
      };
    } catch (error) {
      return {
        ...base,
        status: 'error',
        checkedAt: new Date().toISOString(),
        latencyMs: null,
        error: `Discord injoignable : ${errorMessage(error)}`,
      };
    }
  }
}
