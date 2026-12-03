import { DynamicModule, Module } from '@nestjs/common';

import { DatabaseConfigService } from './configs/database-config.service.js';
import { DATABASE_CONFIG } from './constants/database.constants.js';

/**
 * Database connection config for the memory app: owns the env-backed config
 * service and the derived value token the repositories consume. The current
 * PostgreSQL tables are shared with the main server, which owns the Prisma
 * schema and migrations; this app reads/writes with its own generated client.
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
