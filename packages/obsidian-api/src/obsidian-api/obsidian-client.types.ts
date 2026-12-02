import type { ObsidianPatchFrontmatterInput, ObsidianPatchHeadingInput } from './update-note.types.ts';

/** Live Obsidian connection settings supplied by the consuming application. */
export interface ObsidianConfig {
  /** Whether the integration is enabled. */
  enabled: boolean;
  /** Base URL of the Obsidian Local REST API server. */
  baseUrl: string;
  /** API key used for bearer authentication. */
  apiKey?: string;
  /** Optional PEM certificate authority for a self-signed TLS endpoint. */
  caCertificate?: string;
  /** Default vault folder for newly created notes. */
  vaultFolder: string;
  /** Request timeout in milliseconds. */
  requestTimeoutMs: number;
}

/** One normalized search match with source offsets. */
export interface ObsidianSearchMatch {
  /** Text surrounding the match. */
  context: string;
  /** Inclusive match start offset. */
  start: number;
  /** Exclusive match end offset. */
  end: number;
}

/** Search results for one Markdown note. */
export interface ObsidianSearchResult {
  /** Vault-relative note path. */
  path: string;
  /** Plugin-provided relevance score. */
  score: number;
  /** Total matches before per-file limits, when reported. */
  totalMatches?: number;
  /** Bounded matches included in this result. */
  matches: ObsidianSearchMatch[];
}

/** Revision-checked structure returned alongside a note read. */
export interface ObsidianDocumentMap {
  /** Heading metadata keyed by the plugin's heading identifiers. */
  headings: Record<string, unknown>;
  /** Block identifiers available for targeted operations. */
  blocks: string[];
  /** Frontmatter field paths available for patching. */
  frontmatterFields: string[];
  /** Normalized note revision associated with this map. */
  version: string;
}

/** Versions reported by the plugin's server-info endpoint. */
export interface ObsidianServerVersions {
  /** Obsidian desktop version. */
  obsidian?: string;
  /** Obsidian Local REST API plugin version. */
  self?: string;
}

/** Identity, authentication, and version information returned by the plugin. */
export interface ObsidianServerInfo {
  /** Optional plugin status string. */
  status?: string;
  /** Service identity used to validate the endpoint. */
  service?: string;
  /** Whether the supplied API key was accepted. */
  authenticated?: boolean;
  /** Desktop and plugin versions, when supplied. */
  versions?: ObsidianServerVersions;
}

/** Parameters for a bounded simple search. */
export interface ObsidianSearchInput {
  /** Full-text query sent to the plugin. */
  query: string;
  /** Maximum number of files returned. */
  maxResults?: number;
  /** Maximum matches returned per file. */
  maxMatchesPerFile?: number;
  /** Surrounding context size requested for each match. */
  contextLength?: number;
}

/** Scoped read behavior shared with heading patch operations. */
export type ObsidianReadScope = NonNullable<ObsidianPatchHeadingInput['scope']>;

/** Parameters for reading note content and optionally its document map. */
export interface ObsidianReadInput {
  /** Vault-relative Markdown path. */
  path: string;
  /** Heading path used to limit the read to one section. */
  heading?: string[];
  /** Whether a heading read includes its marker. */
  scope?: ObsidianReadScope;
  /** Whether to fetch and verify the structured document map. */
  includeDocumentMap?: boolean;
}

/** Parameters for creating a note beneath a selected folder. */
export interface ObsidianCreateInput {
  /** Human-readable title converted to the note filename. */
  title: string;
  /** Markdown body without a repeated title H1. */
  content: string;
  /** Optional vault-relative destination folder. */
  folder?: string;
  /** Optional frontmatter tags. */
  tags?: string[];
}

/** Partial mirror of one match range from the plugin's simple-search response. */
export interface ObsidianRawSearchRange {
  /** Inclusive match start offset. */
  start: number;
  /** Exclusive match end offset. */
  end: number;
}

/** Partial mirror of one match from the plugin's simple-search response. */
export interface ObsidianRawSearchMatch {
  /** Text surrounding the match. */
  context: string;
  /** Match offsets within the source document. */
  match: ObsidianRawSearchRange;
}

/** Partial mirror of one file entry from the plugin's simple-search response. */
export interface ObsidianRawSearchEntry {
  /** Vault-relative source filename. */
  filename: string;
  /** Plugin-provided relevance score. */
  score: number;
  /** Total matches before per-file limits. */
  totalMatches?: number;
  /** Bounded matches included in this response. */
  matches?: ObsidianRawSearchMatch[];
}

/** Raw document map whose revision arrives as a quoted HTTP entity tag. */
export interface ObsidianRawDocumentMap extends Omit<ObsidianDocumentMap, 'version'> {
  /** Unnormalized document-map revision. */
  version: string;
}

/** JSON body for heading patch operations. */
export interface ObsidianHeadingPatchInstruction extends Omit<ObsidianPatchHeadingInput, 'path' | 'version' | 'mode'> {
  /** Plugin target discriminator. */
  targetType: 'heading';
}

/** JSON body for frontmatter patch operations. */
export interface ObsidianFrontmatterPatchInstruction extends Omit<
  ObsidianPatchFrontmatterInput,
  'path' | 'version' | 'mode'
> {
  /** Plugin target discriminator. */
  targetType: 'frontmatter';
}

/** Supported non-replacement update bodies. */
export type ObsidianPatchInstruction = ObsidianHeadingPatchInstruction | ObsidianFrontmatterPatchInstruction;
