import {
  DynamicModule,
  type FactoryProvider,
  type InjectionToken,
  Module,
  type OptionalFactoryDependency,
} from '@nestjs/common';
import pino, { type Logger, type LoggerOptions } from 'pino';

import { CORE_LOGGER_OPTIONS, CORE_LOGGER_PINO } from './core-logger.constant.ts';
import { CoreLoggerService } from './core-logger.service.ts';
import { NestLoggerService } from './nest-logger.service.ts';

type LoggerConfigFactory<TDependencies extends unknown[]> = (
  ...deps: TDependencies
) => Promise<LoggerOptions> | LoggerOptions;

interface CoreLoggerModuleOptions<TDependencies extends unknown[]> {
  global?: boolean;
  inject: Array<InjectionToken | OptionalFactoryDependency>;
  useFactory: LoggerConfigFactory<TDependencies>;
}

/**
 * Registers one application-wide Pino instance and the two views over it:
 * the context-first application logger and the Nest framework adapter.
 * Environment-driven options remain the consuming application's concern.
 */
@Module({})
export class CoreLoggerModule {
  static registerAsync<TDependencies extends unknown[]>(
    options: CoreLoggerModuleOptions<TDependencies>,
  ): DynamicModule {
    const optionsProvider: FactoryProvider<LoggerOptions> = {
      provide: CORE_LOGGER_OPTIONS,
      inject: options.inject,
      useFactory: options.useFactory,
    };
    const pinoProvider: FactoryProvider<Logger> = {
      provide: CORE_LOGGER_PINO,
      inject: [CORE_LOGGER_OPTIONS],
      useFactory: (loggerOptions: LoggerOptions): Logger => pino(loggerOptions),
    };
    return {
      global: options.global,
      module: CoreLoggerModule,
      exports: [CORE_LOGGER_OPTIONS, CoreLoggerService, NestLoggerService],
      providers: [optionsProvider, pinoProvider, CoreLoggerService, NestLoggerService],
    };
  }
}
