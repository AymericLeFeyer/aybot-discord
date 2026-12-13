import type { Activity, WebhookState } from '@/domain/monitoring/entities/Activity';
import type { MonitorStatus } from '@/domain/monitoring/entities/MonitorStatus';
import type { MonitorRepository } from '@/domain/monitoring/repositories/MonitorRepository';

export class GetMonitorStatus {
  constructor(private readonly repository: MonitorRepository) {}

  execute(): Promise<MonitorStatus> {
    return this.repository.getStatus();
  }
}

export class TriggerCheck {
  constructor(private readonly repository: MonitorRepository) {}

  execute(): Promise<MonitorStatus> {
    return this.repository.triggerCheck();
  }
}

export class GetActivity {
  constructor(private readonly repository: MonitorRepository) {}

  execute(): Promise<Activity> {
    return this.repository.getActivity();
  }
}

export class GetWebhookStates {
  constructor(private readonly repository: MonitorRepository) {}

  execute(): Promise<WebhookState[]> {
    return this.repository.getWebhookStates();
  }
}
