import { ObsidianClient } from '@triplef/obsidian-api';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ObsidianStatusService } from './obsidian-status.service.js';

const config = {
  enabled: true,
  baseUrl: 'https://obsidian.lan:27124',
  apiKey: 'secret',
  vaultFolder: 'tripleF',
  requestTimeoutMs: 5000,
};

function serviceWith(obsidian: unknown) {
  return new ObsidianStatusService({
    getConfig: () => ({ obsidian }),
  } as never);
}

afterEach(() => vi.restoreAllMocks());

describe('ObsidianStatusService', () => {
  it('requires service identity, authentication, and supported versions', async () => {
    vi.spyOn(ObsidianClient.prototype, 'getServerInfo').mockResolvedValue({
      service: 'Obsidian Local REST API',
      authenticated: true,
      versions: { self: '5.6.0', obsidian: '1.15.1' },
    });
    const result = await serviceWith(config).check(true);
    expect(result).toMatchObject({
      state: 'ready',
      pluginVersion: '5.6.0',
      obsidianVersion: '1.15.1',
    });
  });

  it('marks old plugin versions unsupported', async () => {
    vi.spyOn(ObsidianClient.prototype, 'getServerInfo').mockResolvedValue({
      service: 'Obsidian Local REST API',
      authenticated: true,
      versions: { self: '5.5.9', obsidian: '1.15.1' },
    });
    expect((await serviceWith(config).check(true)).state).toBe('unsupported');
  });

  it('does not probe disabled or incomplete configurations', async () => {
    const probe = vi.spyOn(ObsidianClient.prototype, 'getServerInfo');
    expect(
      (await serviceWith({ ...config, enabled: false }).check()).state,
    ).toBe('disabled');
    expect((await serviceWith({ ...config, baseUrl: '' }).check()).state).toBe(
      'unconfigured',
    );
    expect(probe).not.toHaveBeenCalled();
  });

  it('single-flights concurrent health probes', async () => {
    const probe = vi
      .spyOn(ObsidianClient.prototype, 'getServerInfo')
      .mockResolvedValue({
        service: 'Obsidian Local REST API',
        authenticated: true,
        versions: { self: '5.6.0', obsidian: '1.15.1' },
      });
    const service = serviceWith(config);
    await Promise.all([service.check(), service.check()]);
    expect(probe).toHaveBeenCalledTimes(1);
  });
});
