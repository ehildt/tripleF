import { Injectable } from '@nestjs/common';
import {
  buildCognitionProfileSection,
  buildMemoryProbeSection,
  buildSynopsisProbeSection,
} from '@triplef/agent/prompts';
import type { IntentResult } from '@triplef/agent/schemas';

import {
  EPISODE_PROBE_LIMIT,
  EPISODE_TAG,
} from '../../../../../memory-client/constants/memory-client.constants.js';
import { MemoryCognitionService } from '../../../../../memory-client/services/memory-cognition.service.js';
import { MemoryOverridesService } from '../../../../../memory-client/services/memory-overrides.service.js';
import { MemoryPartitionRecordsService } from '../../../../../memory-client/services/memory-partition-records.service.js';
import { MemorySynopsesService } from '../../../../../memory-client/services/memory-synopses.service.js';
import { splitCognitionProfile } from '../../../../helpers/cognition/split-cognition-profile.helper.js';
import { findLatestUserText } from '../../../../helpers/interpret/find-latest-user-text.helper.js';
import type { HarnessContext } from '../../../context/harness-context.types.js';

import type { InterpretMemoryProbe } from './interpret-memory-context.service.types.js';

/** Resolves persona and memory evidence used during interpretation. */
@Injectable()
export class InterpretMemoryContextService {
  constructor(
    private readonly memoryRecords: MemoryPartitionRecordsService,
    private readonly memorySynopses: MemorySynopsesService,
    private readonly memoryCognition: MemoryCognitionService,
    private readonly memoryOverrides: MemoryOverridesService,
  ) {}

  async resolvePersonaName(ctx: HarnessContext): Promise<string | undefined> {
    const cognitionKey =
      ctx.memoryCognition ?? ctx.memoryPartition ?? ctx.sessionId;
    if (!cognitionKey) return undefined;
    try {
      const snapshot = await this.memoryCognition.getCognition(cognitionKey);
      const profile = snapshot.profile
        ? (JSON.parse(snapshot.profile) as Record<string, unknown> | undefined)
        : undefined;
      const { persona } = splitCognitionProfile(profile);
      const name = persona?.name;
      return typeof name === 'string' && name.trim() ? name.trim() : undefined;
    } catch {
      return undefined;
    }
  }

  async createProbe(
    ctx: HarnessContext,
    intent: IntentResult,
  ): Promise<InterpretMemoryProbe | undefined> {
    const memoryPartition = ctx.memoryPartition ?? ctx.sessionId;
    if (!memoryPartition) return undefined;

    const query = this.buildProbeQuery(ctx, intent);
    if (!query) return undefined;

    const hits = await this.memoryRecords.searchByText({
      memoryPartition,
      text: query,
      limit: 5,
    });
    const probeSection = buildMemoryProbeSection(hits);

    // Synopsis probe: community summaries resolve cross-cutting references
    // even when no individual fact ranks highly.
    const [partitionSynopses, encyclopediaSynopses] = await Promise.all([
      this.memorySynopses.searchSynopses({
        memoryPartition,
        text: query,
        limit: 2,
      }),
      this.memorySynopses.searchSynopses({ text: query, limit: 2 }),
    ]);

    const synopsisSection = buildSynopsisProbeSection([
      ...partitionSynopses,
      ...encyclopediaSynopses,
    ]);

    const cognitionKey =
      ctx.memoryCognition ?? ctx.memoryPartition ?? ctx.sessionId;
    const episodeProbeLimit = await this.resolveEpisodeProbeLimit();

    const episodeHits =
      cognitionKey && episodeProbeLimit > 0
        ? await this.memoryRecords.searchByText({
            memoryCognition: cognitionKey,
            text: query,
            tags: [EPISODE_TAG],
            recency: true,
            limit: episodeProbeLimit,
          })
        : [];

    const episodeSection = episodeHits.length
      ? `RECENT CONVERSATIONS — what you and the user were working on in recent turns (topic-matched):\n${episodeHits.map((hit) => `- ${hit.text}`).join('\n')}`
      : undefined;

    const profileSection = await this.probeCognitionProfile(cognitionKey);

    const section = [
      probeSection,
      synopsisSection,
      episodeSection,
      profileSection,
    ]
      .filter(Boolean)
      .join('\n\n');

    return section ? { section, factHitCount: hits.length } : undefined;
  }

  private buildProbeQuery(ctx: HarnessContext, intent: IntentResult): string {
    const latest =
      findLatestUserText(ctx.request.messages) ?? ctx.lastUserPrompt ?? '';
    const summary = intent.contextSummary?.trim();
    return summary ? `${latest}\n${summary}` : latest;
  }

  private async probeCognitionProfile(
    cognitionKey: string | undefined,
  ): Promise<string | undefined> {
    if (!cognitionKey) return undefined;
    try {
      const snapshot = await this.memoryCognition.getCognition(cognitionKey);
      if (!snapshot.profile) return undefined;
      const { userProfile } = splitCognitionProfile(
        JSON.parse(snapshot.profile) as Record<string, unknown>,
      );
      return userProfile
        ? buildCognitionProfileSection(
            JSON.stringify({
              // Heat precedes the profile so the prompt's character cap
              // cannot truncate every weight on a large profile.
              ...(Object.keys(snapshot.profileHeat ?? {}).length > 0
                ? { retrievalHeat: snapshot.profileHeat }
                : {}),
              ...userProfile,
            }),
          )
        : undefined;
    } catch {
      return undefined;
    }
  }

  private async resolveEpisodeProbeLimit(): Promise<number> {
    try {
      const overrides = await this.memoryOverrides.getOverrides();
      return overrides.episodeProbeLimit ?? EPISODE_PROBE_LIMIT;
    } catch {
      return EPISODE_PROBE_LIMIT;
    }
  }
}
