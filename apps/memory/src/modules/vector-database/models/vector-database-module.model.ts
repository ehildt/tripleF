import type { ModuleMetadata } from '@nestjs/common';

import type { VectorDatabaseConfig } from './vector-database-config.model.js';

type VectorDatabaseConfigFactory = (
  ...deps: any[]
) => Promise<VectorDatabaseConfig> | VectorDatabaseConfig;

export type VectorDatabaseModuleProps = {
  imports?: ModuleMetadata['imports'];
  global?: boolean;
  inject: Array<any>;
  useFactory: VectorDatabaseConfigFactory;
};
