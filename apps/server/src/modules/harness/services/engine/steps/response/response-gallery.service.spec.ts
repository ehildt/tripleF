import type { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import type { ObjectStorageService } from '../../../../../object-storage/services/object-storage.service.js';
import { createHarnessContext } from '../test-fixtures/create-harness-context.fixture.js';
import { createIntentResult } from '../test-fixtures/create-intent-result.fixture.js';

import { ResponseGalleryService } from './response-gallery.service.js';

function createServices(objectExists?: (hash: string) => boolean) {
  const logger = { info: vi.fn() } as unknown as CoreLoggerService;
  const objectStorage = {
    objectExists: vi.fn(),
  } as unknown as ObjectStorageService;
  vi.mocked(objectStorage.objectExists).mockImplementation(
    async (_sessionId, _conversationId, hash) => objectExists?.(hash) ?? true,
  );
  return {
    service: new ResponseGalleryService(logger, objectStorage),
    objectStorage,
    logger,
  };
}

function createContext(template: 'text' | 'describe') {
  const ctx = createHarnessContext({
    sessionId: 'sess-1',
    filters: { conversationId: 'conv-1' },
    processedMeta: [
      {
        name: 'local.png',
        type: 'image/png',
        hash: 'local-hash',
        source: 'local',
      },
      {
        name: 'missing.png',
        type: 'image/png',
        hash: 'missing-hash',
        source: 'cloud',
      },
      {
        name: 'cloud.png',
        type: 'image/png',
        hash: 'cloud-hash',
        source: 'cloud',
      },
    ],
  });
  ctx.outputs.intent = createIntentResult({ template });
  return ctx;
}

function itemHashes(items: { imageUrl: string }[]): string[] {
  return items.map((item) => item.imageUrl.split('/').pop() ?? '');
}

describe('ResponseGalleryService', () => {
  it('drops objects that no longer exist in storage', async () => {
    const { service, objectStorage } = createServices(
      (hash) => hash !== 'missing-hash',
    );

    const gallery = await service.prepare(createContext('text'));

    expect(itemHashes(gallery.limitedItems)).toEqual([
      'local-hash',
      'cloud-hash',
    ]);
    expect(itemHashes(gallery.responseItems)).toEqual([
      'local-hash',
      'cloud-hash',
    ]);
    expect(objectStorage.objectExists).toHaveBeenCalledTimes(3);
  });

  it('offers only cloud candidates to image-task responses', async () => {
    const { service } = createServices((hash) => hash !== 'missing-hash');

    const gallery = await service.prepare(createContext('describe'));

    expect(itemHashes(gallery.limitedItems)).toEqual([
      'local-hash',
      'cloud-hash',
    ]);
    expect(itemHashes(gallery.responseItems)).toEqual(['cloud-hash']);
  });
});
