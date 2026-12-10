import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Prisma } from '../../../generated/prisma/client.js';
import {
  ApiCreateDlqEntry,
  ApiDeleteDlqEntry,
  ApiFindAllDlqEntries,
  ApiFindOneDlqEntry,
  ApiReinstateDlqEntries,
  ApiUpdateDlqEntry,
  ApiUpsertDlqEntry,
} from '../decorators/openapi.decorators.js';
import { CreateDlqEntryDto } from '../dtos/create-dlq-entry.dto.js';
import { DlqParamsDto } from '../dtos/dlq-params.dto.js';
import { QueryDlqEntriesDto } from '../dtos/query-dlq-entries.dto.js';
import { ReinstateDlqDto } from '../dtos/reinstate-dlq.dto.js';
import { ReinstateQueryDto } from '../dtos/reinstate-query.dto.js';
import { UpdateDlqEntryDto } from '../dtos/update-dlq-entry.dto.js';
import { DeadLetterRepository } from '../services/dead-letter.repository.js';
import { DeadLetterCleanupService } from '../services/dead-letter-cleanup.service.js';
import { DlqEventsService } from '../services/dlq-events.service.js';
import { DeadLetterFailureRepository } from '../services/lifecycle/dead-letter-failure.repository.js';
import { JobReinstatementService } from '../services/reinstatement/job-reinstatement.service.js';

@ApiTags('DLQ')
@Controller('dlq')
export class DeadLetterController {
  constructor(
    private readonly dlqRepository: DeadLetterRepository,
    private readonly failureRepository: DeadLetterFailureRepository,
    private readonly jobReinstatementService: JobReinstatementService,
    private readonly dlqEventsService: DlqEventsService,
    private readonly cleanupService: DeadLetterCleanupService,
  ) {}

  @Get()
  @ApiFindAllDlqEntries()
  async findAll(@Query() query: QueryDlqEntriesDto) {
    return this.dlqRepository.findAll({
      status: query.status,
      queueName: query.queueName,
      jobName: query.jobName,
      limit: query.limit,
      offset: query.offset,
      search: query.search,
    });
  }

  @Get(':id')
  @ApiFindOneDlqEntry()
  async findOne(@Param() params: DlqParamsDto) {
    const result = await this.dlqRepository.findById(params.id);
    if (!result) throw new NotFoundException();
    return result;
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateDlqEntry()
  async create(@Body() body: CreateDlqEntryDto) {
    const data: Prisma.DeadLetterJobCreateInput = {
      queueName: body.queueName,
      jobId: body.jobId,
      jobName: body.jobName,
      status: body.status as Prisma.DeadLetterJobCreateInput['status'],
      payload: body.payload as Prisma.InputJsonValue,
      retryConfig: body.retryConfig as Prisma.InputJsonValue,
      failedReason: body.failedReason,
      failedAt: body.failedAt ? new Date(body.failedAt) : undefined,
      attemptsMade: body.attemptsMade,
      totalAttempts: body.totalAttempts,
      failureHistory: body.failureHistory as Prisma.InputJsonValue,
      nextRetryAt: body.nextRetryAt ? new Date(body.nextRetryAt) : undefined,
    };

    const result = await this.dlqRepository.create(data);
    this.dlqEventsService.broadcastEntryUpserted(result);
    return result;
  }

  @Patch(':id')
  @ApiUpdateDlqEntry()
  async update(@Param() params: DlqParamsDto, @Body() body: UpdateDlqEntryDto) {
    const existing = await this.dlqRepository.findById(params.id);
    if (!existing) throw new NotFoundException();
    if (existing.status === 'Removed') {
      throw new BadRequestException(
        `Cannot modify a job with status 'Removed'`,
      );
    }

    const data: Prisma.DeadLetterJobUpdateInput = {
      queueName: body.queueName,
      jobId: body.jobId,
      jobName: body.jobName,
      status: body.status satisfies Prisma.DeadLetterJobUpdateInput['status'],
      payload: body.payload as Prisma.InputJsonValue,
      retryConfig: body.retryConfig as Prisma.InputJsonValue,
      failedReason: body.failedReason,
      failedAt: body.failedAt ? new Date(body.failedAt) : undefined,
      attemptsMade: body.attemptsMade,
      totalAttempts: body.totalAttempts,
      failureHistory: body.failureHistory as Prisma.InputJsonValue,
      nextRetryAt: body.nextRetryAt ? new Date(body.nextRetryAt) : undefined,
    };

    const result = await this.dlqRepository.update(params.id, data);
    this.dlqEventsService.broadcastEntryUpserted(result);
    return result;
  }

  @Patch(':id/upsert')
  @ApiUpsertDlqEntry()
  async upsert(@Param() params: DlqParamsDto, @Body() body: UpdateDlqEntryDto) {
    const existing = await this.dlqRepository.findById(params.id);
    if (!existing) throw new NotFoundException();
    if (existing.status === 'Removed') {
      throw new BadRequestException(
        `Cannot modify a job with status 'Removed'`,
      );
    }

    const result = await this.failureRepository.upsertByQueueJob(
      {
        queueName: existing.queueName,
        jobId: existing.jobId,
        jobName: existing.jobName,
      },
      {
        queueName: body.queueName,
        jobId: body.jobId,
        jobName: body.jobName,
        status: body.status satisfies Prisma.DeadLetterJobCreateInput['status'],
        payload: body.payload as Prisma.InputJsonValue,
        retryConfig: body.retryConfig as Prisma.InputJsonValue,
        failedReason: body.failedReason,
        failedAt: body.failedAt ? new Date(body.failedAt) : undefined,
        attemptsMade: body.attemptsMade,
        totalAttempts: body.totalAttempts,
        failureHistory: body.failureHistory as Prisma.InputJsonValue,
        nextRetryAt: body.nextRetryAt ? new Date(body.nextRetryAt) : undefined,
      },
    );

    this.dlqEventsService.broadcastEntryUpserted(result);
    return result;
  }

  @Delete(':id')
  @ApiDeleteDlqEntry()
  async remove(@Param() params: DlqParamsDto) {
    const existing = await this.dlqRepository.findById(params.id);
    if (!existing) throw new NotFoundException();
    const result = await this.dlqRepository.remove(params.id);
    this.dlqEventsService.broadcastEntryUpserted(result);
    return result;
  }

  @Post('reinstate')
  @HttpCode(HttpStatus.OK)
  @ApiReinstateDlqEntries()
  async reinstate(
    @Query() query: ReinstateQueryDto,
    @Body() body?: ReinstateDlqDto,
  ) {
    const result = await this.jobReinstatementService.reinstate({
      ids: body?.ids,
      batchSize: query.batchSize,
    });

    this.dlqEventsService.broadcastBulkChanged();
    return result;
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  async cleanup() {
    return this.cleanupService.cleanup();
  }
}
