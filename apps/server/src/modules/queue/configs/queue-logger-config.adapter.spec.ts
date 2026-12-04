import { QueueLoggerConfigAdapter } from './queue-logger-config.adapter.js';

describe('QueueLoggerConfigAdapter', () => {
  it('uses the shared level override and server identity', () => {
    const config = QueueLoggerConfigAdapter({
      NODE_ENV: 'production',
      LOG_LEVEL: 'silent',
      QUEUE_LOG_LEVEL: 'debug',
      LOGGER_LEVEL: 'info',
    });

    expect(config.level).toBe('silent');
    expect(config.base).toEqual({ service: 'server' });
  });

  it('uses standard Pino timestamps unless explicitly disabled', () => {
    expect(
      QueueLoggerConfigAdapter({ QUEUE_LOG_TIMESTAMP_ENABLED: 'true' })
        .timestamp,
    ).toBe(true);
    expect(
      QueueLoggerConfigAdapter({ QUEUE_LOG_TIMESTAMP_ENABLED: 'false' })
        .timestamp,
    ).toBe(false);
  });

  it('retains queue and legacy level fallbacks', () => {
    expect(QueueLoggerConfigAdapter({ QUEUE_LOG_LEVEL: 'debug' }).level).toBe(
      'debug',
    );
    expect(QueueLoggerConfigAdapter({ LOGGER_LEVEL: 'warn' }).level).toBe(
      'warn',
    );
  });
});
