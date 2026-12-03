import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseConfigService } from './configs/database-config.service.js';
import { DATABASE_CONFIG } from './constants/database.constants.js';

/**
 * Shared database configuration for the server. The current persistence
 * implementation uses PostgreSQL through Prisma's driver adapter.
 */
@Module({})
export class DatabaseModule {
  private static readonly registration: DynamicModule = {
    module: DatabaseModule,
    exports: [DatabaseConfigService, DATABASE_CONFIG],
    providers: [
      DatabaseConfigService,
      {
        provide: DATABASE_CONFIG,
        inject: [DatabaseConfigService],
        useFactory: (configService: DatabaseConfigService) =>
          configService.config,
      },
    ],
  };

  /**
   * Shared registration object: this app uses Nest's default by-reference
   * dynamic-module ids, so one object per module class keeps multi-site
   * imports a single shared instance (static-module singleton semantics).
   */
  static register(): DynamicModule {
    return DatabaseModule.registration;
  }
}
