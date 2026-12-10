import { Readable } from 'node:stream';

import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { ConversationObjectStorageService } from '../services/conversation-object-storage.service.js';
import { ObjectStorageService } from '../services/object-storage.service.js';
import { ObjectStorageClientService } from '../services/object-storage-client.service.js';

import { ObjectStorageController } from './object-storage.controller.js';

describe('ObjectStorageController', () => {
  let controller: ObjectStorageController;
  let clientService: {
    config: {
      bucket: string;
      endpoint: string;
      region: string;
    };
  };
  let objectStorage: {
    getObjectStreamAndMeta: ReturnType<typeof vi.fn>;
    objectExists: ReturnType<typeof vi.fn>;
    deleteObject: ReturnType<typeof vi.fn>;
  };
  let conversationStorage: {
    listConversationObjectKeys: ReturnType<typeof vi.fn>;
    copyConversationObjects: ReturnType<typeof vi.fn>;
    deleteConversationObjects: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    clientService = {
      config: {
        bucket: 'test-bucket',
        endpoint: 'http://localhost:9000',
        region: 'us-east-1',
      },
    };
    objectStorage = {
      getObjectStreamAndMeta: vi.fn(),
      objectExists: vi.fn(),
      deleteObject: vi.fn(),
    };
    conversationStorage = {
      listConversationObjectKeys: vi.fn(),
      copyConversationObjects: vi.fn(),
      deleteConversationObjects: vi.fn(),
    };

    const module = await Test.createTestingModule({
      controllers: [ObjectStorageController],
      providers: [
        { provide: ObjectStorageClientService, useValue: clientService },
        { provide: ObjectStorageService, useValue: objectStorage },
        {
          provide: ConversationObjectStorageService,
          useValue: conversationStorage,
        },
      ],
    }).compile();

    controller = module.get(ObjectStorageController);
  });

  it('returns object-storage bucket information', () => {
    expect(controller.info()).toEqual(clientService.config);
  });

  it('lists objects under the session/conversation prefix', async () => {
    conversationStorage.listConversationObjectKeys.mockResolvedValue([
      'images/s/c/a.bin',
    ]);
    await expect(
      controller.list({ sessionId: 's', conversationId: 'c' }),
    ).resolves.toEqual(['images/s/c/a.bin']);
    expect(conversationStorage.listConversationObjectKeys).toHaveBeenCalledWith(
      's',
      'c',
    );
  });

  it('throws NotFoundException when no objects are listed', async () => {
    conversationStorage.listConversationObjectKeys.mockResolvedValue([]);
    await expect(
      controller.list({ sessionId: 's', conversationId: 'c' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('streams an object with AWS content-type metadata', async () => {
    const stream = Readable.from(['data']);
    objectStorage.getObjectStreamAndMeta.mockResolvedValue({
      stream,
      meta: { ContentType: 'image/png' },
    });
    const res = {
      type: vi.fn().mockReturnThis(),
      header: vi.fn().mockReturnThis(),
      send: vi.fn((value) => value),
    };

    const result = await controller.getObject(
      { sessionId: 's', conversationId: 'c', hash: 'abc' },
      res as never,
    );

    expect(res.type).toHaveBeenCalledWith('image/png');
    expect(res.header).toHaveBeenCalledWith(
      'Cache-Control',
      'public, max-age=3600',
    );
    expect(res.send).toHaveBeenCalledWith(stream);
    expect(result).toBe(stream);
  });

  it('maps only missing downloads to NotFoundException', async () => {
    objectStorage.getObjectStreamAndMeta.mockRejectedValue(
      Object.assign(new Error('missing'), { name: 'NoSuchKey' }),
    );
    await expect(
      controller.getObject(
        { sessionId: 's', conversationId: 'c', hash: 'abc' },
        {} as never,
      ),
    ).rejects.toThrow(NotFoundException);

    const error = new Error('storage unavailable');
    objectStorage.getObjectStreamAndMeta.mockRejectedValue(error);
    await expect(
      controller.getObject(
        { sessionId: 's', conversationId: 'c', hash: 'abc' },
        {} as never,
      ),
    ).rejects.toBe(error);
  });

  it('reports object existence', async () => {
    objectStorage.objectExists.mockResolvedValue(true);
    await expect(
      controller.exists({ sessionId: 's', conversationId: 'c', hash: 'abc' }),
    ).resolves.toEqual({ exists: true });
  });

  it('deletes one object', async () => {
    await controller.removeObject({
      sessionId: 's',
      conversationId: 'c',
      hash: 'abc',
    });
    expect(objectStorage.deleteObject).toHaveBeenCalledWith('s', 'c', 'abc');
  });

  it('deletes all objects under a prefix through the service', async () => {
    await controller.remove({ sessionId: 's', conversationId: 'c' });
    expect(conversationStorage.deleteConversationObjects).toHaveBeenCalledWith(
      's',
      'c',
    );
  });
});
