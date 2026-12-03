import { describe, expect, it } from 'vitest';

import { ObsidianConfigAdapter } from './obsidian-config.adapter.js';

describe('ObsidianConfigAdapter', () => {
  it('defaults to disabled with the Windows host URL and no API key', () => {
    expect(ObsidianConfigAdapter({})).toEqual({
      enabled: false,
      baseUrl: 'https://host.windows.internal:27124',
      apiKey: undefined,
      caCertificate: undefined,
      vaultFolder: 'tripleF',
      requestTimeoutMs: 5000,
    });
  });

  it('supports remote URLs, escaped CA newlines, and timeout overrides', () => {
    expect(
      ObsidianConfigAdapter({
        OBSIDIAN_ENABLED: 'true',
        OBSIDIAN_BASE_URL: ' https://obsidian.example.test:27124 ',
        OBSIDIAN_API_KEY: 'secret',
        OBSIDIAN_CA_CERT:
          '-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----',
        OBSIDIAN_VAULT_FOLDER: 'Research/AI',
        OBSIDIAN_REQUEST_TIMEOUT_MS: '9000',
      }),
    ).toEqual({
      enabled: true,
      baseUrl: 'https://obsidian.example.test:27124',
      apiKey: 'secret',
      caCertificate:
        '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----',
      vaultFolder: 'Research/AI',
      requestTimeoutMs: 9000,
    });
  });
});
