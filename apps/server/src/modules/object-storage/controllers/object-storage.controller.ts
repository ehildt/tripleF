import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';

import {
  ApiDeleteObject,
  ApiDeleteObjects,
  ApiGetBucketInfo,
  ApiGetObject,
  ApiListObjects,
  ApiObjectExists,
} from '../decorators/object-storage.openapi.js';
import { CopyConversationObjectsDto } from '../dtos/copy-conversation-objects.dto.js';
import { ObjectStorageParamsDto } from '../dtos/object-storage-params.dto.js';
import { ConversationObjectStorageService } from '../services/conversation-object-storage.service.js';
import { isObjectNotFoundError } from '../services/helpers/is-object-not-found-error.helper.js';
import { ObjectStorageService } from '../services/object-storage.service.js';
import { ObjectStorageClientService } from '../services/object-storage-client.service.js';

@ApiTags('Object Storage')
@Controller('object-storage')
export class ObjectStorageController {
  constructor(
    private readonly clientService: ObjectStorageClientService,
    private readonly objectStorage: ObjectStorageService,
    private readonly conversationStorage: ConversationObjectStorageService,
  ) {}

  @Get('info')
  @ApiGetBucketInfo()
  info() {
    return {
      bucket: this.clientService.config.bucket,
      endpoint: this.clientService.config.endpoint,
      region: this.clientService.config.region,
    };
  }

  @Post('copy')
  @ApiOperation({ summary: 'Copy all objects between conversation prefixes' })
  @ApiBody({ type: CopyConversationObjectsDto })
  @ApiResponse({
    status: 201,
    description: 'Every source object was copied to the target prefix.',
  })
  async copyConversationObjects(@Body() body: CopyConversationObjectsDto) {
    const copied = await this.conversationStorage.copyConversationObjects(
      body.sourceSessionId,
      body.sourceConversationId,
      body.targetSessionId,
      body.targetConversationId,
    );
    return { copied };
  }

  @Get(':sessionId/:conversationId')
  @ApiListObjects()
  async list(@Param() params: ObjectStorageParamsDto) {
    const objects = await this.conversationStorage.listConversationObjectKeys(
      params.sessionId,
      params.conversationId,
    );

    if (objects.length === 0) throw new NotFoundException();
    return objects;
  }

  @Get(':sessionId/:conversationId/:hash')
  @ApiGetObject()
  async getObject(
    @Param() params: ObjectStorageParamsDto,
    @Res() res: FastifyReply,
  ) {
    try {
      const { stream, meta } = await this.objectStorage.getObjectStreamAndMeta(
        params.sessionId,
        params.conversationId,
        params.hash!,
      );
      void res.type(meta.ContentType ?? 'application/octet-stream');
      // A transient 404 must not become a cached broken image.
      res.header('Cache-Control', 'public, max-age=3600');
      return res.send(stream);
    } catch (error) {
      if (isObjectNotFoundError(error)) throw new NotFoundException();
      throw error;
    }
  }

  @Get(':sessionId/:conversationId/:hash/exists')
  @ApiObjectExists()
  async exists(@Param() params: ObjectStorageParamsDto) {
    const exists = await this.objectStorage.objectExists(
      params.sessionId,
      params.conversationId,
      params.hash!,
    );
    return { exists };
  }

  @Delete(':sessionId/:conversationId/:hash')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiDeleteObject()
  async removeObject(@Param() params: ObjectStorageParamsDto) {
    await this.objectStorage.deleteObject(
      params.sessionId,
      params.conversationId,
      params.hash!,
    );
  }

  @Delete(':sessionId/:conversationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiDeleteObjects()
  async remove(@Param() params: ObjectStorageParamsDto) {
    await this.conversationStorage.deleteConversationObjects(
      params.sessionId,
      params.conversationId,
    );
  }
}
