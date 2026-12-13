import { describe, expect, it, vi } from 'vitest';
import { DiscordWebhookProbe } from './DiscordWebhookProbe.js';

const A = 'https://discord.com/api/webhooks/111/aaa';
const B = 'https://discord.com/api/webhooks/222/bbb';

describe('DiscordWebhookProbe', () => {
  it('lit chaque webhook une seule fois et le met en cache', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) =>
      String(url) === A
        ? Response.json({ name: 'Annonces', guild_id: '9', channel_id: '8' })
        : new Response('', { status: 404 }),
    );
    const probe = new DiscordWebhookProbe(fetchImpl as typeof fetch);
    const states = await probe.probeAll([A, A, B]);
    expect(states).toEqual([
      expect.objectContaining({ webhookId: '111', status: 'ok', name: 'Annonces', guildId: '9' }),
      expect.objectContaining({ webhookId: '222', status: 'missing' }),
    ]);
    await probe.probeAll([A, B]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('signale un Discord injoignable', async () => {
    const probe = new DiscordWebhookProbe((async () => {
      throw new Error('timeout');
    }) as typeof fetch);
    const [state] = await probe.probeAll([A]);
    expect(state).toMatchObject({ status: 'error', error: 'Discord injoignable : timeout' });
  });
});
