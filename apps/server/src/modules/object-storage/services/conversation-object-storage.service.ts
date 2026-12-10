import {
  CopyObjectCommand,
  ListObjectsV2Command,
  paginateListObjectsV2,
} from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';

import { ObjectStorageService } from './object-storage.service.js';
import { ObjectStorageClientService } from './object-storage-client.service.js';

/** Owns paginated operations over conversation-scoped immutable objects. */
@Injectable()
export class ConversationObjectStorageService {
  constructor(
    private readonly clientService: ObjectStorageClientService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  /** List one explicit conversation without scanning unrelated prefixes. */
  async listConversationObjectKeys(
    sessionId: string,
    conversationId: string,
  ): Promise<string[]> {
    const prefix = `images/${sessionId}/${conversationId}/`;
    const keys: string[] = [];
    for await (const batch of this.iterateObjectKeyBatches(prefix))
      keys.push(...batch);
    return keys;
  }

  /** Copy a complete conversation prefix without buffering object bodies. */
  async copyConversationObjects(
    sourceSessionId: string,
    sourceConversationId: string,
    targetSessionId: string,
    targetConversationId: string,
  ): Promise<number> {
    const sourcePrefix = `images/${sourceSessionId}/${sourceConversationId}/`;
    const targetPrefix = `images/${targetSessionId}/${targetConversationId}/`;
    const bucket = this.clientService.config.bucket;
    let copied = 0;

    for await (const batch of this.iterateObjectKeyBatches(sourcePrefix)) {
      for (const sourceKey of batch) {
        const copySource = encodeURIComponent(`${bucket}/${sourceKey}`).replace(
          /%2F/g,
          '/',
        );
        await this.clientService.client.send(
          new CopyObjectCommand({
            Bucket: bucket,
            Key: `${targetPrefix}${sourceKey.slice(sourcePrefix.length)}`,
            CopySource: copySource,
            MetadataDirective: 'COPY',
          }),
        );
        copied += 1;
      }
    }

    return copied;
  }

  /** Delete one conversation while retaining at most one listing page in memory. */
  async deleteConversationObjects(
    sessionId: string,
    conversationId: string,
  ): Promise<void> {
    const prefix = `images/${sessionId}/${conversationId}/`;
    while (true) {
      const output = await this.clientService.client.send(
        new ListObjectsV2Command({
          Bucket: this.clientService.config.bucket,
          Prefix: prefix,
          MaxKeys: 1000,
        }),
      );
      const batch = (output.Contents ?? []).flatMap((object) =>
        object.Key ? [object.Key] : [],
      );
      if (batch.length === 0) return;
      await this.objectStorage.deleteObjectKeys(batch);
    }
  }

  private async *iterateObjectKeyBatches(
    prefix: string,
  ): AsyncGenerator<string[]> {
    const paginator = paginateListObjectsV2(
      { client: this.clientService.client },
      { Bucket: this.clientService.config.bucket, Prefix: prefix },
    );

    for await (const page of paginator) {
      const keys = (page.Contents ?? []).flatMap((object) =>
        object.Key ? [object.Key] : [],
      );
      if (keys.length > 0) yield keys;
    }
  }
}
