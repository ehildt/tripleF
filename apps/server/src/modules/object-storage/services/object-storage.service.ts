import type { Readable } from 'node:stream';

import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  type HeadObjectOutput,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { hashPayload } from '@triplef/helpers/hash-payload';

import type {
  FastifyMultipartMeta,
  HarnessJobPayload,
} from '../../harness/dtos/harness-job.dto.js';

import { downloadEntryBuffer } from './helpers/download-entry-buffer.helper.js';
import { isObjectNotFoundError } from './helpers/is-object-not-found-error.helper.js';
import { ObjectStorageClientService } from './object-storage-client.service.js';

/** Performs keyed operations on conversation-scoped immutable objects. */
@Injectable()
export class ObjectStorageService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly clientService: ObjectStorageClientService,
  ) {}

  async uploadBuffers(
    sessionId: string | undefined,
    conversationId: string | undefined,
    requestId: string,
    buffers: Buffer[],
    meta?: FastifyMultipartMeta[],
  ): Promise<string[]> {
    return Promise.all(
      buffers.map(async (buffer, index) => {
        const entryMeta = meta?.[index];
        const hash = entryMeta?.hash ?? `${hashPayload(buffer, 'sha256')}`;
        const objectName = this.getObjectKey(sessionId, conversationId, hash);

        try {
          await this.clientService.client.send(
            new HeadObjectCommand({
              Bucket: this.clientService.config.bucket,
              Key: objectName,
            }),
          );
          return objectName;
        } catch (error) {
          if (!isObjectNotFoundError(error)) throw error;

          await this.clientService.client.send(
            new PutObjectCommand({
              Bucket: this.clientService.config.bucket,
              Key: objectName,
              Body: buffer,
              ContentLength: buffer.length,
              ContentType: this.getObjectContentType(entryMeta),
              Metadata: {
                // Provenance only: the conversation prefix owns retention.
                requestid: requestId,
                hash,
                // Header values must stay printable ASCII: unicode filenames
                // (and spaces) can otherwise break request signing.
                filename:
                  entryMeta?.name?.replace(/\s|[^\x20-\x7e]/g, '-') ??
                  `image-${index + 1}`,
              },
            }),
          );
          return objectName;
        }
      }),
    );
  }

  async downloadBuffers(
    sessionId: string | undefined,
    conversationId: string | undefined,
    meta: HarnessJobPayload['meta'],
  ): Promise<{
    buffers: Buffer[];
    keptMeta: HarnessJobPayload['meta'];
  }> {
    const results = await Promise.all(
      meta.map(async (entry) => {
        const objectName = this.getObjectKey(
          sessionId,
          conversationId,
          entry.hash,
        );
        return downloadEntryBuffer(entry, {
          objectName,
          client: this.clientService.client,
          bucket: this.clientService.config.bucket,
          logger: this.logger,
          context: ObjectStorageService.name,
        });
      }),
    );

    const kept = results.filter((r): r is NonNullable<typeof r> => r !== null);

    return {
      buffers: kept.map((r) => r.buffer),
      keptMeta: kept.map((r) => r.entry),
    };
  }

  /** Download one object by hash; return null only when it is missing. */
  async downloadBuffer(
    sessionId: string | undefined,
    conversationId: string | undefined,
    hash: string,
  ): Promise<Buffer | null> {
    const objectName = this.getObjectKey(sessionId, conversationId, hash);
    try {
      const output = await this.clientService.client.send(
        new GetObjectCommand({
          Bucket: this.clientService.config.bucket,
          Key: objectName,
        }),
      );

      if (!output.Body)
        throw new Error(`Object ${objectName} returned no response body`);

      return Buffer.from(await output.Body.transformToByteArray());
    } catch (error) {
      if (isObjectNotFoundError(error)) return null;
      throw error;
    }
  }

  /** Object-storage API path for a known-present object. */
  buildFileUrl(
    sessionId: string | undefined,
    conversationId: string | undefined,
    hash: string,
  ): string {
    return this.buildObjectStorageUrl(
      sessionId ?? 'unknown-session',
      conversationId ?? 'unknown-conversation',
      hash,
    );
  }

  async getObjectUrl(
    sessionId: string,
    conversationId: string,
    hash: string,
  ): Promise<string | null> {
    const objectName = this.getObjectKey(sessionId, conversationId, hash);
    try {
      await this.clientService.client.send(
        new HeadObjectCommand({
          Bucket: this.clientService.config.bucket,
          Key: objectName,
        }),
      );
      return this.buildObjectStorageUrl(sessionId, conversationId, hash);
    } catch (error) {
      if (isObjectNotFoundError(error)) return null;
      throw error;
    }
  }

  async getObjectStreamAndMeta(
    sessionId: string,
    conversationId: string,
    hash: string,
  ): Promise<{
    stream: Readable;
    meta: HeadObjectOutput;
  }> {
    const objectName = this.getObjectKey(sessionId, conversationId, hash);
    const meta = await this.clientService.client.send(
      new HeadObjectCommand({
        Bucket: this.clientService.config.bucket,
        Key: objectName,
      }),
    );

    const output = await this.clientService.client.send(
      new GetObjectCommand({
        Bucket: this.clientService.config.bucket,
        Key: objectName,
      }),
    );

    if (!output.Body)
      throw new Error(`Object ${objectName} returned no response body`);

    return { stream: output.Body as Readable, meta };
  }

  async objectExists(
    sessionId: string,
    conversationId: string,
    hash: string,
  ): Promise<boolean> {
    const objectName = this.getObjectKey(sessionId, conversationId, hash);
    try {
      await this.clientService.client.send(
        new HeadObjectCommand({
          Bucket: this.clientService.config.bucket,
          Key: objectName,
        }),
      );
      return true;
    } catch (error) {
      if (isObjectNotFoundError(error)) return false;
      throw error;
    }
  }

  async deleteObject(
    sessionId: string,
    conversationId: string,
    hash: string,
  ): Promise<void> {
    const objectName = this.getObjectKey(sessionId, conversationId, hash);
    await this.clientService.client.send(
      new DeleteObjectCommand({
        Bucket: this.clientService.config.bucket,
        Key: objectName,
      }),
    );
  }

  async deleteObjectKeys(objectKeys: string[]): Promise<void> {
    for (let index = 0; index < objectKeys.length; index += 1000) {
      const batch = objectKeys.slice(index, index + 1000);
      const output = await this.clientService.client.send(
        new DeleteObjectsCommand({
          Bucket: this.clientService.config.bucket,
          Delete: {
            Objects: batch.map((Key) => ({ Key })),
            Quiet: true,
          },
        }),
      );
      const errors = output.Errors ?? [];
      if (errors.length > 0) {
        const details = errors
          .slice(0, 10)
          .map((error) =>
            `${error.Key ?? '<unknown>'}: ${error.Code ?? 'Unknown'} ${error.Message ?? ''}`.trim(),
          )
          .join('; ');
        throw new Error(
          `Object storage failed to delete ${errors.length} object(s): ${details}`,
        );
      }
    }
  }

  private getObjectKey(
    sessionId: string | undefined,
    conversationId: string | undefined,
    hash: string,
  ): string {
    return `images/${sessionId ?? 'unknown-session'}/${conversationId ?? 'unknown-conversation'}/${hash}.bin`;
  }

  private getObjectContentType(meta: FastifyMultipartMeta | undefined): string {
    return meta?.type ?? 'application/octet-stream';
  }

  private buildObjectStorageUrl(
    sessionId: string,
    conversationId: string,
    hash: string,
  ): string {
    return `/api/v1/object-storage/${sessionId}/${conversationId}/${hash}`;
  }
}
