import pino, { type Level } from 'pino';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CoreLoggerService } from './core-logger.service.ts';
import type { CoreLogData } from './core-logger.service.types.ts';

const mockLogger = {
  trace: vi.fn(),
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  fatal: vi.fn(),
  isLevelEnabled: vi.fn().mockReturnValue(true),
};

function createService(): CoreLoggerService {
  return new CoreLoggerService(mockLogger as never);
}

function createRealService(level: Level | 'silent' = 'info') {
  const lines: string[] = [];
  const logger = pino(
    { level, base: undefined, timestamp: false },
    {
      write(line: string): void {
        lines.push(line);
      },
    },
  );
  return { service: new CoreLoggerService(logger), lines };
}

describe('CoreLoggerService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const)(
    'routes %s with context first and structured data second',
    (method) => {
      createService()[method]('ExampleService', {
        msg: 'hello',
        requestId: 'r-1',
      });
      expect(mockLogger[method]).toHaveBeenCalledWith({ context: 'ExampleService', requestId: 'r-1' }, 'hello');
    },
  );

  it('preserves an Error under the err binding', () => {
    const error = new Error('boom');
    createService().error('ExampleService', { msg: 'failed', err: error });
    expect(mockLogger.error).toHaveBeenCalledWith({ context: 'ExampleService', err: error }, 'failed');
  });

  it('discards reserved fields without mutating the caller data', () => {
    const data = {
      msg: 'hello',
      context: 'OverrideService',
      service: 'other-service',
      level: 10,
      time: 0,
      requestId: 'r-1',
    } as unknown as CoreLogData;
    const original = { ...data };

    createService().info('ExampleService', data);

    expect(mockLogger.info).toHaveBeenCalledWith({ context: 'ExampleService', requestId: 'r-1' }, 'hello');
    expect(data).toEqual(original);
  });

  it('delegates level checks to the shared Pino instance', () => {
    expect(createService().isLevelEnabled('debug')).toBe(true);
    expect(mockLogger.isLevelEnabled).toHaveBeenCalledWith('debug');
  });

  it('serializes context, message, error, and metadata into one JSON record', () => {
    const { service, lines } = createRealService();
    const error = new Error('boom');

    service.error('ExampleService', {
      msg: 'failed',
      err: error,
      requestId: 'r-1',
    });

    expect(lines).toHaveLength(1);
    const record = JSON.parse(lines[0]);
    expect(record).toMatchObject({
      level: 50,
      context: 'ExampleService',
      msg: 'failed',
      requestId: 'r-1',
      err: { type: 'Error', message: 'boom' },
    });
    expect(record.err.stack).toContain('Error: boom');
    expect(record).not.toHaveProperty('time');
  });

  it('filters levels below the configured threshold', () => {
    const { service, lines } = createRealService('warn');

    service.debug('ExampleService', { msg: 'debug' });
    service.info('ExampleService', { msg: 'info' });
    service.warn('ExampleService', { msg: 'warn' });
    service.error('ExampleService', { msg: 'error' });

    expect(lines).toHaveLength(2);
    expect(lines.map((line) => JSON.parse(line).msg)).toEqual(['warn', 'error']);
  });

  it('emits nothing when configured as silent', () => {
    const { service, lines } = createRealService('silent');

    service.info('ExampleService', { msg: 'info' });
    service.error('ExampleService', { msg: 'error' });
    service.fatal('ExampleService', { msg: 'fatal' });

    expect(lines).toHaveLength(0);
  });
});
