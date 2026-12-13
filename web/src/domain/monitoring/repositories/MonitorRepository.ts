import type { Activity, WebhookState } from '../entities/Activity';
import type { MonitorStatus } from '../entities/MonitorStatus';

export interface MonitorRepository {
  getStatus(): Promise<MonitorStatus>;
  /** Lance immédiatement une vérification de toutes les chaînes. */
  triggerCheck(): Promise<MonitorStatus>;
  /** Journal d'activité : passages, envois Discord, derniers flux lus. */
  getActivity(): Promise<Activity>;
  /** État des webhooks Discord (nom, serveur, salon). */
  getWebhookStates(): Promise<WebhookState[]>;
}
