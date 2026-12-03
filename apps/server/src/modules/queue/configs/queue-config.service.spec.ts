import { beforeEach, describe, expect, it, vi } from 'vitest';

import { QueueConfigAdapter } from './queue-config.adapter.js';
import { QueueConfigService } from './queue-config.service.js';

describe('QueueConfigAdapter', () => {
  it('returns expected config from env object', () => {
    const config = QueueConfigAdapter({
      QUEUE_HOST: 'redis.example.com',
      QUEUE_PORT: '6380',
      QUEUE_USERNAME: 'admin',
      QUEUE_PASSWORD: 'secret',
      QUEUE_USE_TLS: 'true',
      QUEUE_TLS_REJECT_UNAUTHORIZED: 'false',
      QUEUE_TLS_CERT: 'cert-data',
      QUEUE_TLS_KEY: 'key-data',
      QUEUE_TLS_CA: 'ca-data',
      QUEUE_TLS_PASSPHRASE: 'passphrase',
    });

    expect(config.connection!.host).toBe('redis.example.com');
    expect(config.connection!.port).toBe(6380);
    expect(config.connection!.username).toBe('admin');
    expect(config.connection!.password).toBe('secret');
    expect(config.connection!.tls).toBeDefined();
    expect(config.connection!.tls?.rejectUnauthorized).toBe(false);
    expect(config.connection!.tls?.cert).toBe('cert-data');
    expect(config.connection!.tls?.key).toBe('key-data');
    expect(config.connection!.tls?.ca).toBe('ca-data');
    expect(config.connection!.tls?.passphrase).toBe('passphrase');
  });

  it('uses default values when env vars are not provided', () => {
    const config = QueueConfigAdapter({});

    expect(config.connection!.host).toBeUndefined();
    expect(config.connection!.port).toBe(6379);
    expect(config.connection!.connectTimeout).toBe(30000);
    expect(config.connection!.commandTimeout).toBe(30000);
    expect(config.defaultJobOptions!.lifo).toBe(false);
    expect(config.defaultJobOptions!.attempts).toBe(3);
    const backoff = config.defaultJobOptions!.backoff as unknown as {
      type?: string;
      delay: number;
    };
    // Unset QUEUE_BACKOFF_TYPE used to produce `{ type: undefined }` and
    // crash retries with "Unknown backoff strategy undefined" — the adapter
    // defaults to exponential (see the backoff fix in todo.md round 3).
    expect(backoff.type).toBe('exponential');
    expect(backoff.delay).toBe(10000);
    expect(config.failedJobRetryDelayMs).toBe(300_000);
    expect(config.failedJobReinstateBatchSize).toBe(10);
  });

  it('applies custom failedJobRetryDelayMs and failedJobReinstateBatchSize values', () => {
    const config = QueueConfigAdapter({
      FAILED_JOB_RETRY_DELAY_MS: '600000',
      FAILED_JOB_REINSTATE_BATCH_SIZE: '50',
    });

    expect(config.failedJobRetryDelayMs).toBe(600_000);
    expect(config.failedJobReinstateBatchSize).toBe(50);
  });

  it('does not set TLS when QUEUE_USE_TLS is not set', () => {
    const config = QueueConfigAdapter({});

    expect(config.connection!.tls).toBeUndefined();
  });

  it('applies default TLS rejectUnauthorized when QUEUE_USE_TLS is set', () => {
    const config = QueueConfigAdapter({
      QUEUE_USE_TLS: 'true',
    });

    expect(config.connection!.tls).toBeDefined();
    expect(config.connection!.tls?.rejectUnauthorized).toBe(true);
  });
});

describe('QueueConfigService', () => {
  let service: QueueConfigService;

  beforeEach(() => {
    vi.stubEnv('QUEUE_HOST', 'test-redis');
    vi.stubEnv('QUEUE_PORT', '6380');
    service = new QueueConfigService();
  });

  it('returns config from adapter', () => {
    const config = service.config;

    expect(config.connection!.host).toBe('test-redis');
    expect(config.connection!.port).toBe(6380);
  });
});
