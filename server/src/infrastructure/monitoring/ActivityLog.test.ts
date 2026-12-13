import { describe, expect, it } from 'vitest';
import type { NotificationGateway } from '../../domain/notification/repositories/NotificationGateway.js';
import type { YoutubeGateway } from '../../domain/youtube/repositories/YoutubeGateway.js';
import { ActivityLog, webhookIdOf } from './ActivityLog.js';

const WEBHOOK = 'https://discord.com/api/webhooks/123456/secret-token';

describe('webhookIdOf', () => {
  it("extrait l'identifiant sans le jeton", () => {
    expect(webhookIdOf(WEBHOOK)).toBe('123456');
    expect(webhookIdOf('https://example.com')).toBeNull();
  });
});

describe('ActivityLog', () => {
  it('journalise les envois réussis et échoués sans changer leur résultat', async () => {
    const log = new ActivityLog();
    let fail = false;
    const inner: NotificationGateway = {
      send: async () => {
        if (fail) throw new Error('Webhook introuvable');
      },
    };
    const gateway = log.notificationGateway(inner, 'notification');
    await gateway.send(
      WEBHOOK,
      { content: 'a' },
      {
        subscriptionId: 's1',
        channelName: 'Chaîne',
        videoTitle: 'Vidéo',
        videoUrl: 'https://youtu.be/x',
      },
    );
    fail = true;
    await expect(gateway.send(WEBHOOK, { content: 'b' })).rejects.toThrow('Webhook introuvable');

    const snapshot = log.snapshot();
    expect(snapshot.discord.okCount).toBe(1);
    expect(snapshot.discord.errorCount).toBe(1);
    expect(snapshot.discord.lastError).toBe('Webhook introuvable');
    // le plus récent d'abord, jamais le jeton
    expect(snapshot.deliveries.map((d) => d.ok)).toEqual([false, true]);
    expect(snapshot.deliveries[1]).toMatchObject({ webhookId: '123456', videoTitle: 'Vidéo' });
    expect(JSON.stringify(snapshot)).not.toContain('secret-token');
  });

  it('garde le dernier flux lu par chaîne', async () => {
    const log = new ActivityLog();
    const inner: YoutubeGateway = {
      resolveChannelId: async () => 'UC1',
      getChannelFeed: async (id) => ({
        channel: { id, name: 'Chaîne', url: '' },
        videos: [
          {
            id: 'v1',
            title: 'Vidéo',
            url: 'https://www.youtube.com/watch?v=v1',
            channelId: id,
            channelName: 'Chaîne',
            publishedAt: new Date('2026-12-01T10:00:00Z'),
            thumbnailUrl: null,
            isShort: false,
          },
        ],
      }),
    };
    await log.youtubeGateway(inner).getChannelFeed('UC1');
    const snapshot = log.snapshot();
    expect(snapshot.youtube.okCount).toBe(1);
    expect(snapshot.feeds.UC1?.videos[0]).toMatchObject({
      id: 'v1',
      publishedAt: '2026-12-01T10:00:00.000Z',
    });
  });

  it('limite le nombre de passages gardés', () => {
    const log = new ActivityLog();
    for (let i = 0; i < 300; i++) {
      log.recordRun({
        at: new Date(i).toISOString(),
        durationMs: 1,
        checked: 1,
        notified: 0,
        errors: 0,
      });
    }
    expect(log.snapshot().runs).toHaveLength(288);
  });
});
