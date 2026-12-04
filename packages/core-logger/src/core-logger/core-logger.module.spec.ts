import type { DynamicModule, FactoryProvider, InjectionToken } from '@nestjs/common';
import type { Logger, LoggerOptions } from 'pino';

import { CORE_LOGGER_OPTIONS, CORE_LOGGER_PINO } from './core-logger.constant.ts';
import { CoreLoggerModule } from './core-logger.module.ts';
import { CoreLoggerService } from './core-logger.service.ts';
import { NestLoggerService } from './nest-logger.service.ts';

const LOGGER_CONFIG = Symbol('LOGGER_CONFIG');

interface LoggerConfig {
  options: LoggerOptions;
}

function getFactoryProvider<T>(module: DynamicModule, token: InjectionToken): FactoryProvider<T> {
  const provider = module.providers?.find(
    (candidate) => typeof candidate === 'object' && 'provide' in candidate && candidate.provide === token,
  );
  if (!provider || !('useFactory' in provider)) {
    throw new Error(`Factory provider not found for ${String(token)}`);
  }
  return provider as FactoryProvider<T>;
}

describe('CoreLoggerModule', () => {
  it('registers one shared Pino provider and exports both logger services', () => {
    const registration = CoreLoggerModule.registerAsync({
      global: true,
      inject: [],
      useFactory: () => ({ level: 'silent' }),
    });

    expect(registration.global).toBe(true);
    expect(registration.providers).toHaveLength(4);
    expect(registration.exports).toEqual([CORE_LOGGER_OPTIONS, CoreLoggerService, NestLoggerService]);
    expect(registration.exports).not.toContain(CORE_LOGGER_PINO);
  });

  it('resolves async options and builds Pino from those options', async () => {
    const config: LoggerConfig = {
      options: { level: 'silent', base: undefined, timestamp: false },
    };
    const registration = CoreLoggerModule.registerAsync({
      inject: [LOGGER_CONFIG],
      useFactory: async (resolvedConfig: LoggerConfig) => resolvedConfig.options,
    });
    const optionsProvider = getFactoryProvider<LoggerOptions>(registration, CORE_LOGGER_OPTIONS);
    const pinoProvider = getFactoryProvider<Logger>(registration, CORE_LOGGER_PINO);

    expect(optionsProvider.inject).toEqual([LOGGER_CONFIG]);
    expect(pinoProvider.inject).toEqual([CORE_LOGGER_OPTIONS]);

    const options = await optionsProvider.useFactory(config);
    const logger = await pinoProvider.useFactory(options);

    expect(logger.level).toBe('silent');
    expect(logger.isLevelEnabled('fatal')).toBe(false);
  });
});
