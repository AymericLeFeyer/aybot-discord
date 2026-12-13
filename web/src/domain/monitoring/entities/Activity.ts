/** Un passage du poller (journal en mémoire du serveur, remis à zéro au redémarrage). */
export interface RunRecord {
  at: string;
  durationMs: number;
  checked: number;
  notified: number;
  errors: number;
}

/** Un envoi vers un webhook Discord : notification du poller ou bouton « Tester ». */
export interface DeliveryRecord {
  at: string;
  kind: 'notification' | 'test';
  webhookId: string | null;
  ok: boolean;
  latencyMs: number;
  error: string | null;
  subscriptionId: string | null;
  channelName: string | null;
  videoTitle: string | null;
  videoUrl: string | null;
}

export interface ServiceHealth {
  lastOkAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  okCount: number;
  errorCount: number;
  avgLatencyMs: number | null;
  lastLatencyMs: number | null;
}

export interface FeedVideo {
  id: string;
  title: string;
  url: string;
  publishedAt: string;
  isShort: boolean;
}

export interface FeedSnapshot {
  fetchedAt: string;
  videos: FeedVideo[];
}

export interface Activity {
  startedAt: string;
  runs: RunRecord[];
  /** Du plus récent au plus ancien. */
  deliveries: DeliveryRecord[];
  youtube: ServiceHealth;
  discord: ServiceHealth;
  /** Dernier flux RSS lu, par ID de chaîne. */
  feeds: Record<string, FeedSnapshot>;
}

/** État d'un webhook Discord, lu par le serveur (GET, mis en cache 15 min). */
export interface WebhookState {
  webhookId: string;
  status: 'ok' | 'missing' | 'error';
  name: string | null;
  guildId: string | null;
  channelId: string | null;
  checkedAt: string;
  latencyMs: number | null;
  error: string | null;
}
