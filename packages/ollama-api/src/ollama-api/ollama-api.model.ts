import type { createOllama } from 'ollama-ai-provider-v2';

/** The effective Ollama connection at request time (env baseline + live overrides). */
export interface OllamaConnection {
  /** Ollama API base URL, with or without an HTTP scheme. */
  host: string;
  /** Optional Bearer credential used for authenticated local or cloud requests. */
  apiKey?: string;
}

/** Execution location resolved for a model: the configured host or Ollama Cloud. */
export type ModelOrigin = 'local' | 'cloud';

/** Partial model details nested in the `/api/show` response. */
interface ShowResultDetails {
  /** Human-readable parameter count reported by Ollama. */
  parameter_size?: string;
  /** Model quantization identifier reported by Ollama. */
  quantization_level?: string;
}

/**
 * Partial response mirrored from Ollama's `/api/show` endpoint. Only fields
 * used for capability detection and catalog enrichment are represented.
 */
export interface ShowResult {
  /** Capability identifiers reported by Ollama, such as `vision` or `tools`. */
  capabilities?: string[];
  /** Raw model metadata used for vision fallback and context-length detection. */
  model_info?: Record<string, unknown>;
  /** Partial model details nested in the `/api/show` response. */
  details?: ShowResultDetails;
}

/** Internal model-tag shape normalized from Ollama `/api/tags` and stamped with its origin. */
export interface TaggedModel {
  /** Canonical model name, including its tag when Ollama supplies one. */
  name: string;
  /** Partial raw detail metadata mirrored from the `/api/tags` entry. */
  details?: Record<string, unknown>;
  /** Host category on which this tagged model is available. */
  origin: ModelOrigin;
}

/** Public model-catalog entry enriched from partial `/api/tags` and `/api/show` responses. */
export interface ModelCatalogEntry {
  /** Canonical model name shown to consumers. */
  model: string;
  /** Execution location used by the provider-client factory. */
  origin: ModelOrigin;
  /** Raw parameter-size metadata when supplied by either Ollama endpoint. */
  parameter_size?: unknown;
  /** Raw quantization metadata when supplied by either Ollama endpoint. */
  quantization_level?: unknown;
  /** Raw model-family metadata when supplied by Ollama. */
  family?: unknown;
  /** Capabilities reported by `/api/show`; empty when none were reported. */
  capabilities: string[];
  /** Context window extracted from model metadata when available. */
  context_length?: number;
}

/** Complete catalog returned by `OllamaApiService.getModels`. */
export interface OllamaModelsCatalog {
  /** Enriched models available through the configured local and cloud connections. */
  models: ModelCatalogEntry[];
}

/** The provider factory returned by `createOllama` — one per host/API-key pair. */
export type OllamaProvider = ReturnType<typeof createOllama>;
