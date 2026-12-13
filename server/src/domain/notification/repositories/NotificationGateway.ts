export interface NotificationPayload {
  content: string;
}

/** Ce que l'envoi concerne (journal d'activité) : n'influe pas sur l'envoi lui-même. */
export interface NotificationContext {
  subscriptionId: string;
  channelName: string;
  videoTitle: string;
  videoUrl: string;
}

export interface NotificationGateway {
  send(
    webhookUrl: string,
    payload: NotificationPayload,
    context?: NotificationContext,
  ): Promise<void>;
}
