import type { Ref } from 'vue';

type MemoryOverrideRef<T> = Ref<T | undefined>;
type SaveNumberOverride = (value: number) => Promise<void>;
type SaveStringOverride = (value: string) => Promise<void>;
type SaveBooleanOverride = (value: boolean) => Promise<void>;
type ResearchProvider = 'serper' | 'bright-data';

/** Memory feature state and persistence actions shared by Settings and memory views. */
export interface MemoryOverridesSurface {
  /** Serialized cognition-profile character cap. */
  cognitionLimit: MemoryOverrideRef<number>;
  /** Weight applied to episode recency during retrieval. */
  episodeRecencyWeight: MemoryOverrideRef<number>;
  /** Episode recency decay horizon in seconds. */
  episodeRecencyScaleSeconds: MemoryOverrideRef<number>;
  /** Midpoint of the episode recency decay curve. */
  episodeRecencyMidpoint: MemoryOverrideRef<number>;
  /** Maximum recent episodes injected into a request. */
  episodeProbeLimit: MemoryOverrideRef<number>;
  /** Minimum retrieval score for an episode to enter context. */
  episodeScoreThreshold: MemoryOverrideRef<number>;
  /** Maximum nodes displayed by the memory constellation. */
  constellationNodeLimit: MemoryOverrideRef<number>;
  /** Model used for partition consolidation. */
  consolidateModel: MemoryOverrideRef<string>;
  /** Model used for encyclopedia classification. */
  classifyModel: MemoryOverrideRef<string>;
  /** Model used for partition reflection. */
  reflectModel: MemoryOverrideRef<string>;
  /** Model used for conviction synthesis. */
  convictionModel: MemoryOverrideRef<string>;
  /** Model used for cluster summarization. */
  clusterModel: MemoryOverrideRef<string>;
  /** Whether partition reflection follows consolidation automatically. */
  partitionReflectAutoEnabled: MemoryOverrideRef<boolean>;
  /** Whether cognition reflection follows profile generation automatically. */
  cognitionReflectAutoEnabled: MemoryOverrideRef<boolean>;
  /** Whether encyclopedia reflection follows classification automatically. */
  encyclopediaReflectAutoEnabled: MemoryOverrideRef<boolean>;
  /** Whether conviction synthesis follows reflection automatically. */
  convictionAutoEnabled: MemoryOverrideRef<boolean>;
  /** Whether clustering follows graph-changing maintenance automatically. */
  clusterAutoEnabled: MemoryOverrideRef<boolean>;
  /** Maximum records offered to one reflection batch. */
  reflectBatchLimit: MemoryOverrideRef<number>;
  /** Maximum candidates screened per reflection batch. */
  reflectMaxCandidates: MemoryOverrideRef<number>;
  /** Maximum evidence records offered to one conviction batch. */
  convictionBatchLimit: MemoryOverrideRef<number>;
  /** Maximum convictions emitted for one cluster. */
  convictionMaxPerCluster: MemoryOverrideRef<number>;
  /** Minimum members required to form a structural cluster. */
  clusterMinMembers: MemoryOverrideRef<number>;
  /** Whether hierarchical RAPTOR summarization is enabled. */
  raptorEnabled: MemoryOverrideRef<boolean>;
  /** Whether memory heat is tracked. */
  heatTrackingEnabled: MemoryOverrideRef<boolean>;
  /** Maximum hierarchy depth for RAPTOR summaries. */
  raptorMaxDepth: MemoryOverrideRef<number>;
  /** Whether gap-filling research is enabled. */
  researchEnabled: MemoryOverrideRef<boolean>;
  /** Whether research may search for missing evidence. */
  researchSearchEnabled: MemoryOverrideRef<boolean>;
  /** Search provider used by gap-filling research. */
  researchProvider: MemoryOverrideRef<ResearchProvider>;
  /** Model used for research-gap triage. */
  researchModel: MemoryOverrideRef<string>;
  /** Maximum gaps triaged in one research run. */
  researchGapLimit: MemoryOverrideRef<number>;
  /** Maximum deep-dive depth per research chain. */
  researchMaxDepth: MemoryOverrideRef<number>;
  /** Maximum pages fetched per research run. */
  researchFetchBudget: MemoryOverrideRef<number>;
  /** Maximum contested frictions screened per research run. */
  researchFrictionLimit: MemoryOverrideRef<number>;
  /** Whether the current effective configuration is loading. */
  isLoading: Ref<boolean>;
  /** Persist the cognition-profile cap. */
  saveCognitionLimit: SaveNumberOverride;
  /** Persist the episode recency weight. */
  saveEpisodeRecencyWeight: SaveNumberOverride;
  /** Persist the episode recency decay horizon. */
  saveEpisodeRecencyScaleSeconds: SaveNumberOverride;
  /** Persist the episode recency midpoint. */
  saveEpisodeRecencyMidpoint: SaveNumberOverride;
  /** Persist the episode probe limit. */
  saveEpisodeProbeLimit: SaveNumberOverride;
  /** Persist the episode score threshold. */
  saveEpisodeScoreThreshold: SaveNumberOverride;
  /** Persist the constellation node limit. */
  saveConstellationNodeLimit: SaveNumberOverride;
  /** Persist and optionally warm the consolidation model. */
  saveConsolidateModel: SaveStringOverride;
  /** Persist and optionally warm the classification model. */
  saveClassifyModel: SaveStringOverride;
  /** Persist and optionally warm the reflection model. */
  saveReflectModel: SaveStringOverride;
  /** Persist and optionally warm the conviction model. */
  saveConvictionModel: SaveStringOverride;
  /** Persist and optionally warm the cluster model. */
  saveClusterModel: SaveStringOverride;
  /** Persist automatic partition reflection. */
  savePartitionReflectAutoEnabled: SaveBooleanOverride;
  /** Persist automatic cognition reflection. */
  saveCognitionReflectAutoEnabled: SaveBooleanOverride;
  /** Persist automatic encyclopedia reflection. */
  saveEncyclopediaReflectAutoEnabled: SaveBooleanOverride;
  /** Persist automatic conviction synthesis. */
  saveConvictionAutoEnabled: SaveBooleanOverride;
  /** Persist automatic clustering. */
  saveClusterAutoEnabled: SaveBooleanOverride;
  /** Persist the reflection batch limit. */
  saveReflectBatchLimit: SaveNumberOverride;
  /** Persist the reflection candidate cap. */
  saveReflectMaxCandidates: SaveNumberOverride;
  /** Persist the conviction batch limit. */
  saveConvictionBatchLimit: SaveNumberOverride;
  /** Persist the per-cluster conviction cap. */
  saveConvictionMaxPerCluster: SaveNumberOverride;
  /** Persist the cluster membership minimum. */
  saveClusterMinMembers: SaveNumberOverride;
  /** Persist RAPTOR enablement. */
  saveRaptorEnabled: SaveBooleanOverride;
  /** Persist memory-heat tracking. */
  saveHeatTrackingEnabled: SaveBooleanOverride;
  /** Persist the RAPTOR depth limit. */
  saveRaptorMaxDepth: SaveNumberOverride;
  /** Persist gap-filling research enablement. */
  saveResearchEnabled: SaveBooleanOverride;
  /** Persist research search enablement. */
  saveResearchSearchEnabled: SaveBooleanOverride;
  /** Persist the research search provider. */
  saveResearchProvider: SaveStringOverride;
  /** Persist and optionally warm the research model. */
  saveResearchModel: SaveStringOverride;
  /** Persist the research gap limit. */
  saveResearchGapLimit: SaveNumberOverride;
  /** Persist the research depth limit. */
  saveResearchMaxDepth: SaveNumberOverride;
  /** Persist the research fetch budget. */
  saveResearchFetchBudget: SaveNumberOverride;
  /** Persist the research friction limit. */
  saveResearchFrictionLimit: SaveNumberOverride;
}
