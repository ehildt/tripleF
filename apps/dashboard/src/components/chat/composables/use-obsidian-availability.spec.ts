import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  warning: vi.fn(),
  fetchStatus: vi.fn(),
}));

vi.mock('@/api/obsidian.api', () => ({
  fetchObsidianStatus: mocks.fetchStatus,
}));
vi.mock('@/composables/use-toast/use-toast', () => ({
  useToast: () => ({ warning: mocks.warning }),
}));

const providerResponse = {
  obsidian: {
    enabled: true,
    baseUrl: 'https://obsidian.lan:27124',
    apiKey: 'abcd********wxyz',
    vaultFolder: 'tripleF',
    requestTimeoutMs: 5000,
  },
};

async function loadAvailability() {
  const { useObsidianAvailability } =
    await import('./use-obsidian-availability');
  return useObsidianAvailability();
}

describe('useObsidianAvailability outage lifecycle', () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.warning.mockClear();
    mocks.fetchStatus.mockReset();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(providerResponse),
      }),
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it('warns once per continuous outage and once again after recovery', async () => {
    mocks.fetchStatus.mockResolvedValue({
      state: 'unreachable',
      checkedAt: '2026-01-01T00:00:00Z',
    });
    const availability = await loadAvailability();
    await availability.refresh();
    await availability.refresh(true);
    expect(mocks.warning).toHaveBeenCalledTimes(1);

    mocks.fetchStatus.mockResolvedValue({
      state: 'ready',
      checkedAt: '2026-01-01T00:01:00Z',
    });
    await availability.refresh(true);
    expect(mocks.warning).toHaveBeenCalledTimes(1);

    mocks.fetchStatus.mockResolvedValue({
      state: 'unreachable',
      checkedAt: '2026-01-01T00:02:00Z',
    });
    await availability.refresh(true);
    expect(mocks.warning).toHaveBeenCalledTimes(2);
  });
});
