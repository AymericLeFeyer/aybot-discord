import type { Activity, WebhookState } from '@/domain/monitoring/entities/Activity';
import type { MonitorStatus } from '@/domain/monitoring/entities/MonitorStatus';
import { httpRequest } from '@/infrastructure/http/httpClient';

export const monitoringApi = {
  getStatus: () => httpRequest<MonitorStatus>('/status'),
  triggerCheck: () => httpRequest<MonitorStatus>('/check', { method: 'POST' }),
  getActivity: () => httpRequest<Activity>('/activity'),
  getWebhookStates: () => httpRequest<WebhookState[]>('/discord/webhooks'),
};
