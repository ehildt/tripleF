import {
  DiskHealthIndicator,
  HealthCheckService,
  HealthIndicatorService,
  HttpHealthIndicator,
  MemoryHealthIndicator,
} from '@nestjs/terminus';
import { Test, TestingModule } from '@nestjs/testing';

import { AppConfigService } from '../../../configs/app-config.service.js';
import { DeadLetterPrismaService } from '../../dead-letter/services/dead-letter-prisma.service.js';
import { MemoryHealthIndicator as MemoryAppHealthIndicator } from '../../memory-client/services/memory-health-indicator.service.js';
import { ObjectStorageClientService } from '../../object-storage/services/object-storage-client.service.js';
import { ObjectStorageHealthIndicator } from '../../object-storage/services/object-storage-health-indicator.service.js';
import { OllamaOverridesService } from '../../ollama/services/ollama-overrides.service.js';

import { DatabaseHealthIndicator } from './database-health-indicator.service.js';
import { HealthService } from './health.service.js';

describe('HealthService', () => {
  let service: HealthService;
  let healthCheckService: HealthCheckService;
  let httpHealthIndicator: HttpHealthIndicator;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthService,
        DatabaseHealthIndicator,
        ObjectStorageHealthIndicator,
        {
          provide: DeadLetterPrismaService,
          useValue: {
            ping: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ObjectStorageClientService,
          useValue: {
            ping: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: HealthCheckService,
          useValue: {
            check: vi
              .fn()
              .mockImplementation(async (checks: Array<() => unknown>) => {
                await Promise.all(checks.map((check) => check()));
                return { status: 'ok' };
              }),
          },
        },
        {
          provide: HttpHealthIndicator,
          useValue: {
            pingCheck: vi.fn().mockReturnValue({ status: 'ok' }),
          },
        },
        {
          provide: MemoryHealthIndicator,
          useValue: {
            checkHeap: vi.fn().mockReturnValue({ status: 'ok' }),
            checkRSS: vi.fn().mockReturnValue({ status: 'ok' }),
          },
        },
        {
          provide: DiskHealthIndicator,
          useValue: {
            checkStorage: vi.fn().mockReturnValue({ status: 'ok' }),
          },
        },
        {
          provide: HealthIndicatorService,
          useValue: {
            check: vi.fn().mockReturnValue({
              up: vi.fn().mockReturnValue({ status: 'up' }),
              down: vi.fn().mockReturnValue({ status: 'down' }),
            }),
          },
        },
        {
          provide: OllamaOverridesService,
          useValue: {
            getConfig: () => ({
              host: 'http://localhost:11434/api',
            }),
          },
        },
        {
          provide: AppConfigService,
          useValue: {
            config: {
              health: {
                diskPath: '/',
                diskThresholdPercent: 0.8,
                memoryHeap: 256 * 1024 * 1024,
                memoryRSS: 256 * 1024 * 1024,
              },
            },
          },
        },
        {
          provide: MemoryAppHealthIndicator,
          useValue: {
            check: vi.fn().mockReturnValue({ status: 'up' }),
          },
        },
      ],
    }).compile();

    service = module.get<HealthService>(HealthService);
    healthCheckService = module.get<HealthCheckService>(HealthCheckService);
    httpHealthIndicator = module.get<HttpHealthIndicator>(HttpHealthIndicator);
  });

  describe('checkReady', () => {
    it('calls health check service with correct checks', async () => {
      const result = await service.checkReady();

      expect(healthCheckService.check).toHaveBeenCalled();
      const checkCall = (healthCheckService.check as ReturnType<typeof vi.fn>)
        .mock.calls[0][0];
      expect(checkCall).toHaveLength(7);
      expect(result).toEqual({ status: 'ok' });
    });

    it('pings the Ollama tags endpoint', async () => {
      await service.checkReady();

      expect(httpHealthIndicator.pingCheck).toHaveBeenCalledWith(
        'ollama',
        'http://localhost:11434/api/tags',
      );
    });
  });

  describe('checkLive', () => {
    it('calls health check service with empty array', async () => {
      const result = await service.checkLive();

      expect(healthCheckService.check).toHaveBeenCalledWith([]);
      expect(result).toEqual({ status: 'ok' });
    });
  });

  describe('checkReady with undefined health config', () => {
    it('uses default values when health config is undefined', async () => {
      const checkFn = vi.fn().mockReturnValue({ status: 'ok' });
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          HealthService,
          DatabaseHealthIndicator,
          ObjectStorageHealthIndicator,
          {
            provide: DeadLetterPrismaService,
            useValue: {
              ping: vi.fn().mockResolvedValue(undefined),
            },
          },
          {
            provide: ObjectStorageClientService,
            useValue: {
              ping: vi.fn().mockResolvedValue(undefined),
            },
          },
          {
            provide: HealthCheckService,
            useValue: {
              check: checkFn,
            },
          },
          {
            provide: HttpHealthIndicator,
            useValue: {
              pingCheck: vi.fn().mockReturnValue({ status: 'ok' }),
            },
          },
          {
            provide: MemoryHealthIndicator,
            useValue: {
              checkHeap: vi.fn().mockReturnValue({ status: 'ok' }),
              checkRSS: vi.fn().mockReturnValue({ status: 'ok' }),
            },
          },
          {
            provide: DiskHealthIndicator,
            useValue: {
              checkStorage: vi.fn().mockReturnValue({ status: 'ok' }),
            },
          },
          {
            provide: HealthIndicatorService,
            useValue: {
              check: vi.fn().mockReturnValue({
                up: vi.fn().mockReturnValue({ status: 'up' }),
                down: vi.fn().mockReturnValue({ status: 'down' }),
              }),
            },
          },
          {
            provide: OllamaOverridesService,
            useValue: {
              getConfig: () => ({
                host: 'http://localhost:11434/api',
              }),
            },
          },
          {
            provide: AppConfigService,
            useValue: {
              config: {}, // health is undefined
            },
          },
          {
            provide: MemoryAppHealthIndicator,
            useValue: {
              check: vi.fn().mockReturnValue({ status: 'up' }),
            },
          },
        ],
      }).compile();

      const svc = module.get<HealthService>(HealthService);
      await svc.checkReady();

      expect(checkFn).toHaveBeenCalled();
      const checkCall = checkFn.mock.calls[0][0];
      expect(checkCall).toHaveLength(7);
    });
  });
});
