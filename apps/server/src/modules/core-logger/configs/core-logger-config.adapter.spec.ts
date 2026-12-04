import { CoreLoggerConfigAdapter } from './core-logger-config.adapter.js';

describe('CoreLoggerConfigAdapter', () => {
  it('uses the shared level override and server identity', () => {
    const config = CoreLoggerConfigAdapter({
      NODE_ENV: 'production',
      LOG_LEVEL: 'silent',
      LOGGER_LEVEL: 'debug',
    });

    expect(config.level).toBe('silent');
    expect(config.base).toEqual({ service: 'server' });
  });

  it('retains LOGGER_LEVEL as the fallback', () => {
    expect(CoreLoggerConfigAdapter({ LOGGER_LEVEL: 'trace' }).level).toBe(
      'trace',
    );
  });
});
