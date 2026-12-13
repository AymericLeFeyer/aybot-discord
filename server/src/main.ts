import { CheckSubscriptions } from './application/subscription/usecases/CheckSubscriptions.js';
import { CreateSubscription } from './application/subscription/usecases/CreateSubscription.js';
import { DeleteSubscription } from './application/subscription/usecases/DeleteSubscription.js';
import { ListSubscriptions } from './application/subscription/usecases/ListSubscriptions.js';
import { SendTestNotification } from './application/subscription/usecases/SendTestNotification.js';
import { UpdateSubscription } from './application/subscription/usecases/UpdateSubscription.js';
import { ActivityLog } from './infrastructure/monitoring/ActivityLog.js';
import { DiscordWebhookProbe } from './infrastructure/monitoring/DiscordWebhookProbe.js';
import { DiscordWebhookClient } from './infrastructure/notification/api/DiscordWebhookClient.js';
import { Poller } from './infrastructure/scheduler/Poller.js';
import { JsonFileSubscriptionRepository } from './infrastructure/subscription/repositories/JsonFileSubscriptionRepository.js';
import { YoutubeRssClient } from './infrastructure/youtube/api/YoutubeRssClient.js';
import { createApp } from './presentation/http/createApp.js';
import { config } from './shared/config.js';
import { logger } from './shared/logger.js';

const subscriptions = new JsonFileSubscriptionRepository(config.dataFile);
// Journal d'activité en mémoire : il observe les appels YouTube et Discord sans les modifier.
const activity = new ActivityLog();
const youtube = activity.youtubeGateway(new YoutubeRssClient());
const discordClient = new DiscordWebhookClient();
const discord = activity.notificationGateway(discordClient, 'notification');
const discordTest = activity.notificationGateway(discordClient, 'test');

const poller = new Poller(
  new CheckSubscriptions(subscriptions, youtube, discord),
  config.pollIntervalMinutes,
  (run) => activity.recordRun(run),
);

const app = createApp({
  listSubscriptions: new ListSubscriptions(subscriptions),
  createSubscription: new CreateSubscription(subscriptions, youtube),
  updateSubscription: new UpdateSubscription(subscriptions),
  deleteSubscription: new DeleteSubscription(subscriptions),
  sendTestNotification: new SendTestNotification(subscriptions, youtube, discordTest),
  poller,
  activity,
  webhookProbe: new DiscordWebhookProbe(),
  webDistDir: config.webDistDir,
});

const server = app.listen(config.port, () => {
  logger.info(`aybot écoute sur http://localhost:${config.port} (données : ${config.dataFile})`);
  poller.start();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    poller.stop();
    server.close(() => process.exit(0));
  });
}
