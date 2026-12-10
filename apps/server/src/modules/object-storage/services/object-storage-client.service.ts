import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketLifecycleConfigurationCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  Inject,
  Injectable,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import type { ObjectStorageConfig } from '../configs/object-storage-config.adapter.js';
import { OBJECT_STORAGE_CONFIG } from '../constants/object-storage.constants.js';

import { isObjectNotFoundError } from './helpers/is-object-not-found-error.helper.js';

/** Owns the S3 connection, bucket bootstrap, retention policy, and readiness. */
@Injectable()
export class ObjectStorageClientService
  implements OnModuleInit, OnModuleDestroy
{
  private _client: S3Client | null = null;

  constructor(
    private readonly logger: CoreLoggerService,
    @Inject(OBJECT_STORAGE_CONFIG)
    private readonly _config: ObjectStorageConfig,
  ) {}

  get client(): S3Client {
    if (!this._client)
      throw new Error('Object storage client is not initialized');

    return this._client;
  }

  get config(): ObjectStorageConfig {
    return this._config;
  }

  async onModuleInit(): Promise<void> {
    if (!this._client) {
      this._client = new S3Client({
        endpoint: this._config.endpoint,
        region: this._config.region,
        credentials: {
          accessKeyId: this._config.accessKeyId,
          secretAccessKey: this._config.secretAccessKey,
        },
        forcePathStyle: true,
      });
    }

    try {
      await this.client.send(
        new HeadBucketCommand({ Bucket: this._config.bucket }),
      );
    } catch (error) {
      const name = (error as { name?: unknown })?.name;
      if (!isObjectNotFoundError(error) && name !== 'NoSuchBucket') throw error;
      await this.client.send(
        new CreateBucketCommand({ Bucket: this._config.bucket }),
      );
    }

    await this.setBucketLifecycle();
  }

  onModuleDestroy(): void {
    this._client?.destroy();
    this._client = null;
  }

  async ping(): Promise<void> {
    await this.client.send(
      new HeadBucketCommand({ Bucket: this._config.bucket }),
    );
  }

  private async setBucketLifecycle(): Promise<void> {
    try {
      await this.client.send(
        new PutBucketLifecycleConfigurationCommand({
          Bucket: this._config.bucket,
          LifecycleConfiguration: {
            Rules: [
              {
                ID: `expire-job-buffers-${this._config.imageTtlDays}d`,
                Status: 'Enabled',
                Filter: { Prefix: 'images/' },
                Expiration: { Days: this._config.imageTtlDays },
              },
            ],
          },
        }),
      );
    } catch (error) {
      // Lifecycle configuration is best-effort for S3-compatible local stores.
      this.logger.warn(ObjectStorageClientService.name, {
        msg: 'Failed to set bucket lifecycle policy',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }
}
