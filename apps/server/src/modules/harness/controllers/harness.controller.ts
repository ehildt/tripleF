import { MultipartFile } from '@fastify/multipart';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CoreLoggerService } from '@triplef/core-logger';
import { OllamaApiService } from '@triplef/ollama-api';
import type { FastifyReply } from 'fastify';

import { ModelWarmupService } from '../../ollama/services/model-warmup.service.js';
import { NumCtxConfigService } from '../configs/numctx-config.service.js';
import {
  AttachmentsField,
  DocumentHashesField,
  DocumentTextLimitField,
  HarnessLLMHeader,
  HarnessStreamQuery,
  OriginalsField,
  PromptField,
} from '../decorators/harness.decorator.js';
import {
  ApiCancelJob,
  ApiConvertDocuments,
  ApiGetModels,
  ApiHarness,
  ApiWarmModel,
} from '../decorators/harness.openapi.js';
import { CancelHarnessJobDto } from '../dtos/cancel-harness-job.dto.js';
import { CancelHarnessJobResponseDto } from '../dtos/cancel-harness-job-response.dto.js';
import { ConvertDocumentsQueryDto } from '../dtos/convert-documents-query.dto.js';
import { HarnessControllerResponse } from '../dtos/harness-response.dto.js';
import { HarnessStreamQueryDto } from '../dtos/harness-stream-query.dto.js';
import { Prompt } from '../dtos/prompt.dto.js';
import { WarmModelDto } from '../dtos/warm-model.dto.js';
import { WarmModelResponseDto } from '../dtos/warm-model-response.dto.js';
import { buildCatalogEtag } from '../helpers/catalog/catalog-etag.helper.js';
import { parseSessionMetadata } from '../helpers/json/parse-session-metadata.helper.js';
import { DocumentConversionService } from '../services/documents/document-conversion.service.js';
import type { ConvertedDocumentResult } from '../services/documents/document-conversion.service.types.js';
import { HarnessQueueService } from '../services/queue/harness-queue.service.js';

import { mapPromptPreview } from './helpers/map-prompt-preview.helper.js';
import { mapSessionImage } from './helpers/map-session-image.helper.js';
import { matchesIfNoneMatch } from './helpers/matches-if-none-match.helper.js';
import { normalizePromptMessages } from './helpers/normalize-prompt-messages.helper.js';
import { sortCatalogModels } from './helpers/sort-catalog-models.helper.js';

/** Response body returned after select-time document conversion. */
interface ConvertedDocumentsResponse {
  /** Successfully converted documents in their original upload order. */
  documents: ConvertedDocumentResult[];
}

@ApiTags('Harness')
@Controller('harness')
export class HarnessController {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly harnessQueueService: HarnessQueueService,
    private readonly documentConversionService: DocumentConversionService,
    private readonly ollamaApiService: OllamaApiService,
    private readonly numCtxConfigService: NumCtxConfigService,
    private readonly modelWarmupService: ModelWarmupService,
  ) {}

  @Post('documents')
  @ApiConvertDocuments()
  async convertDocuments(
    @Query() query: ConvertDocumentsQueryDto,
    @OriginalsField() originals?: Array<MultipartFile>,
    @DocumentHashesField() hashes?: string[],
  ): Promise<ConvertedDocumentsResponse> {
    const payloads = originals?.length
      ? await this.harnessQueueService.toFilePayloads(originals, hashes, false)
      : [];
    const documents = await this.documentConversionService.convertDocuments(
      query.sessionId,
      query.conversationId,
      payloads,
    );
    return { documents };
  }

  @Post()
  @ApiHarness()
  @HttpCode(HttpStatus.ACCEPTED)
  async harnessStream(
    @HarnessLLMHeader() model: string,
    @HarnessStreamQuery() query: HarnessStreamQueryDto,
    @PromptField() prompt?: Prompt | Prompt[],
    @AttachmentsField() attachments?: Array<MultipartFile>,
    @OriginalsField() originals?: Array<MultipartFile>,
    @DocumentTextLimitField() documentTextLimit?: number,
  ): Promise<HarnessControllerResponse> {
    if (!model) throw new BadRequestException('Missing x-harness-llm header');

    const { requestId, roomId, stream, numCtx, event, think, language } = query;
    const normalizedPrompt = normalizePromptMessages(prompt);
    const sessionMetadata = parseSessionMetadata(query.sessionMetadata);
    const frontendHashes = sessionMetadata?.images?.map((img) => img.hash);
    const frontendOriginalHashes = sessionMetadata?.originals?.map(
      (original) => original.hash,
    );

    const attachmentResults = await this.harnessQueueService.toFilePayloads(
      attachments ?? [],
      frontendHashes,
    );

    const originalResults = await this.harnessQueueService.toFilePayloads(
      originals ?? [],
      frontendOriginalHashes,
      false,
    );

    const results = [...attachmentResults, ...originalResults].filter(
      (result) => result.buffer && result.meta,
    );

    this.logger.info(HarnessController.name, {
      msg: 'Harness request received',
      requestId,
      step: 'receive',
      sessionId: query.sessionId,
      memoryPartition: query.memoryPartition ?? query.sessionId,
      memoryCognition: query.memoryCognition,
      conversationId: query.conversationId,
      roomId,
      hasNewImages: query.hasNewImages,
      newImageCount: results.length,
      promptMessages: normalizedPrompt?.map(mapPromptPreview),
      sessionMetadataImages: sessionMetadata?.images?.map(mapSessionImage),
    });

    // Await the object-storage upload before answering: the client promotes pending
    // previews to storage URLs as soon as the 202 lands, so the bytes must be
    // durably stored first — otherwise the first preview request races the
    // putObject and 404s. Enqueueing stays inside emit (fast, fire-and-forget
    // from the client's perspective once the upload is done).
    const job = await this.harnessQueueService.emit({
      buffers: results.map((result) => result.buffer),
      meta: results.map((result) => result.meta),
      filters: {
        model,
        requestId,
        sessionId: query.sessionId,
        memoryPartition: query.memoryPartition,
        memoryCognition: query.memoryCognition,
        conversationId: query.conversationId,
        conversationTitle: query.conversationTitle,
        conversationFirstTurn: query.conversationFirstTurn,
        conversationRetry: query.conversationRetry,
        roomId,
        stream,
        numCtx,
        prompt: normalizedPrompt,
        event,
        think,
        hasNewImages: query.hasNewImages,
        sessionMetadata: query.sessionMetadata,
        language,
        documentTextLimit,
        graphRag: query.graphRag,
        obsidianAutoSave: query.obsidianAutoSave ?? false,
        obsidianWorkingNotePath: query.obsidianWorkingNotePath,
        obsidianConversationFolder: query.obsidianConversationFolder,
      },
    });

    if (!job)
      throw new ServiceUnavailableException(
        'Harness request could not be queued',
      );

    return {
      realtime: {
        event,
        roomId,
        requestId,
      },
    };
  }

  @Post('cancel')
  @ApiCancelJob()
  async cancelJob(
    @Body() body: CancelHarnessJobDto,
  ): Promise<CancelHarnessJobResponseDto> {
    const canceled = await this.harnessQueueService.cancel(body.requestId);

    return {
      success: canceled,
      message: canceled
        ? 'Job canceled successfully'
        : 'Job not found or already completed',
      requestId: body.requestId,
    };
  }

  @Post('warm')
  @ApiWarmModel()
  async warmModel(@Body() body: WarmModelDto): Promise<WarmModelResponseDto> {
    this.modelWarmupService.warm(body.model);
    return { success: true, model: body.model };
  }

  @Get('models')
  @ApiGetModels()
  async getModels(
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() res: FastifyReply,
  ): Promise<FastifyReply> {
    const models = await this.ollamaApiService.getModels();

    const payload = {
      ...models,
      models: sortCatalogModels(models.models),
      numCtxOptions: this.numCtxConfigService.config,
    };

    const etag = buildCatalogEtag(payload);
    res.header('ETag', etag);
    if (matchesIfNoneMatch(ifNoneMatch, etag))
      return res.status(HttpStatus.NOT_MODIFIED).send();
    return res.send(payload);
  }
}
