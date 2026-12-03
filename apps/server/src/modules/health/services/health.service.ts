import { Injectable } from '@nestjs/common';
import {
  DiskHealthIndicator,
  HealthCheck,
  HealthCheckService,
  HttpHealthIndicator,
  MemoryHealthIndicator,
} from '@nestjs/terminus';

import { AppConfigService } from '../../../configs/app-config.service.js';
import { MemoryHealthIndicator as MemoryAppHealthIndicator } from '../../memory-client/services/memory-health-indicator.service.js';
import { ObjectStorageHealthIndicator } from '../../object-storage/services/object-storage-health-indicator.service.js';
import { OllamaOverridesService } from '../../ollama/services/ollama-overrides.service.js';

import { DatabaseHealthIndicator } from './database-health-indicator.service.js';

@Injectable()
export class HealthService {
  constructor(
    private readonly health: HealthCheckService,
    private readonly http: HttpHealthIndicator,
    private readonly memory: MemoryHealthIndicator,
    private readonly disk: DiskHealthIndicator,
    private readonly ocfg: OllamaOverridesService,
    private readonly acfg: AppConfigService,
    private readonly databaseIndicator: DatabaseHealthIndicator,
    private readonly objectStorageIndicator: ObjectStorageHealthIndicator,
    private readonly memoryIndicator: MemoryAppHealthIndicator,
  ) {}

  @HealthCheck()
  checkReady() {
    return this.health.check([
      () =>
        this.disk.checkStorage('disk', {
          path: this.acfg.config.health!.diskPath ?? '/',
          thresholdPercent:
            this.acfg.config.health!.diskThresholdPercent ?? 0.8,
        }),
      () =>
        this.memory.checkHeap(
          'memory_heap',
          this.acfg.config.health!.memoryHeap!,
        ),
      () =>
        this.memory.checkRSS('memory_rss', this.acfg.config.health!.memoryRSS!),
      () => this.http.pingCheck('ollama', this.buildOllamaPingUrl()),
      () => this.databaseIndicator.check('postgres'),
      () => this.objectStorageIndicator.check('object_storage'),
      () => this.memoryIndicator.check('memory'),
    ]);
  }

  @HealthCheck()
  checkLive() {
    return this.health.check([]);
  }

  private buildOllamaPingUrl(): string {
    const host = this.ocfg.getConfig().host;
    return host.startsWith('http') ? `${host}/tags` : `http://${host}/api/tags`;
  }
}
