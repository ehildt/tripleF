import { buildObsidianNoteContent } from './helpers/build-obsidian-note-content.helper.js';
import { buildObsidianNotePath } from './helpers/build-obsidian-note-path.helper.js';
import { encodeObsidianPath } from './helpers/encode-obsidian-path.helper.js';
import { normalizeObsidianNotePath } from './helpers/normalize-obsidian-note-path.helper.js';
import { normalizeObsidianVersion } from './helpers/normalize-obsidian-version.helper.js';
import { resolveObsidianStatusError } from './helpers/resolve-obsidian-status-error.helper.js';
import type { ObsidianCreateSuccess } from './create-note.types.js';
import type { ObsidianDeleteSuccess } from './delete-note.types.js';
import {
  DEFAULT_SEARCH_CONTEXT_LENGTH,
  DEFAULT_SEARCH_MAX_MATCHES_PER_FILE,
  DEFAULT_SEARCH_MAX_RESULTS,
  MAX_METADATA_RESPONSE_BYTES,
  MAX_NOTE_CHARS,
  MAX_READ_RESPONSE_BYTES,
  OBSIDIAN_STATUS_ERROR_MESSAGES,
} from './obsidian-client.constant.js';
import type {
  ObsidianConfig,
  ObsidianCreateInput,
  ObsidianDocumentMap,
  ObsidianPatchInstruction,
  ObsidianRawDocumentMap,
  ObsidianRawSearchEntry,
  ObsidianReadInput,
  ObsidianReadScope,
  ObsidianSearchInput,
  ObsidianSearchResult,
  ObsidianServerInfo,
} from './obsidian-client.types.js';
import { ObsidianClientError } from './obsidian-client-error.js';
import { obsidianRequest } from './obsidian-request.transport.js';
import type { ObsidianResponse } from './obsidian-request.transport.types.js';
import type { ObsidianOpenSuccess } from './open-note.types.js';
import type { ObsidianReadSuccess } from './read-note.types.js';
import type { ObsidianSearchSuccess } from './search-notes.types.js';
import type { ObsidianUpdateInput, ObsidianUpdateSuccess } from './update-note.types.js';

/** Small typed consumer client for the community Local REST API plugin. */
export class ObsidianClient {
  constructor(private readonly config: ObsidianConfig) {}

  /** Fetch plugin identity, authentication, and version information. */
  async getServerInfo(signal?: AbortSignal): Promise<ObsidianServerInfo> {
    const response = await obsidianRequest(this.config, {
      method: 'GET',
      path: '/',
      signal,
      maxResponseBytes: MAX_METADATA_RESPONSE_BYTES,
    });
    this.assertStatus(response, 200);
    return this.parseJson<ObsidianServerInfo>(response);
  }

  /** Execute a bounded simple search and normalize its matches. */
  async search(input: ObsidianSearchInput, signal?: AbortSignal): Promise<ObsidianSearchSuccess> {
    const response = await obsidianRequest(this.config, {
      method: 'POST',
      path: '/search/simple/',
      signal,
      query: {
        query: input.query,
        maxResults: input.maxResults ?? DEFAULT_SEARCH_MAX_RESULTS,
        maxMatchesPerFile: input.maxMatchesPerFile ?? DEFAULT_SEARCH_MAX_MATCHES_PER_FILE,
        contextLength: input.contextLength ?? DEFAULT_SEARCH_CONTEXT_LENGTH,
      },
    });
    this.assertStatus(response, 200);
    const data = this.parseJson<ObsidianRawSearchEntry[]>(response);
    const valid =
      Array.isArray(data) &&
      data.every(
        (entry) =>
          entry &&
          typeof entry.filename === 'string' &&
          typeof entry.score === 'number' &&
          (entry.matches ?? []).every(
            (match) =>
              typeof match.context === 'string' &&
              Number.isFinite(match.match?.start) &&
              Number.isFinite(match.match?.end),
          ),
      );
    if (!valid) {
      throw new ObsidianClientError(
        'invalid_response',
        'Obsidian returned an invalid search response',
        response.status,
      );
    }
    const allResults = data.map((entry) => ({
      path: entry.filename,
      score: entry.score,
      totalMatches: entry.totalMatches,
      matches: (entry.matches ?? []).map((match) => ({
        context: match.context,
        start: match.match.start,
        end: match.match.end,
      })),
    }));
    const results: ObsidianSearchResult[] = allResults.filter((entry) => entry.path.toLowerCase().endsWith('.md'));
    const reportedTotal = Number(this.header(response, 'total-results'));
    const totalResults = Number.isFinite(reportedTotal) && reportedTotal >= 0 ? reportedTotal : results.length;
    return {
      ok: true,
      query: input.query,
      results,
      totalResults,
      limited:
        totalResults > results.length ||
        results.some((entry) => entry.totalMatches !== undefined && entry.totalMatches > entry.matches.length),
    };
  }

  /** Read bounded note content with an optional revision-checked document map. */
  async read(input: ObsidianReadInput, signal?: AbortSignal): Promise<ObsidianReadSuccess> {
    const path = normalizeObsidianNotePath(input.path);
    const response = await this.readResponse(path, input.heading, input.scope, signal);
    if (response.body.length > MAX_NOTE_CHARS) {
      throw new ObsidianClientError(
        'response_too_large',
        'Obsidian note exceeds the safe whole-read limit',
        undefined,
        path,
      );
    }
    const version = normalizeObsidianVersion(this.header(response, 'etag'));
    let documentMap: ObsidianDocumentMap | undefined;
    if (input.includeDocumentMap) {
      const mapResponse = await obsidianRequest(this.config, {
        method: 'GET',
        path: `/vault/${encodeObsidianPath(path)}`,
        headers: { Accept: 'application/vnd.olrapi.document-map+json' },
        signal,
      });
      this.assertStatus(mapResponse, 200, path);
      const map = this.parseJson<ObsidianRawDocumentMap>(mapResponse);
      documentMap = {
        headings: map.headings ?? {},
        blocks: map.blocks ?? [],
        frontmatterFields: map.frontmatterFields ?? [],
        version: normalizeObsidianVersion(map.version),
      };
      if (documentMap.version !== version) {
        throw new ObsidianClientError(
          'revision_conflict',
          'Obsidian note changed while it was being read; retry the read',
          412,
          path,
        );
      }
    }
    return { ok: true, path, content: response.body, version, documentMap };
  }

  /** Create one note without overwriting an existing path. */
  async create(input: ObsidianCreateInput, signal?: AbortSignal): Promise<ObsidianCreateSuccess> {
    const path = buildObsidianNotePath(input.title, input.folder ?? this.config.vaultFolder);
    const response = await obsidianRequest(this.config, {
      method: 'PUT',
      path: `/vault/${encodeObsidianPath(path)}`,
      signal,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'If-None-Match': '*',
      },
      body: buildObsidianNoteContent(input.content, input.tags),
    });
    this.assertStatus(response, 204, path, 'already_exists');
    return {
      ok: true,
      created: true,
      path,
      version: normalizeObsidianVersion(this.header(response, 'etag')),
    };
  }

  /** Replace note content or apply a conditional structured patch. */
  async update(input: ObsidianUpdateInput, signal?: AbortSignal): Promise<ObsidianUpdateSuccess> {
    const path = normalizeObsidianNotePath(input.path);
    const version = normalizeObsidianVersion(input.version);
    const isReplace = input.mode === 'replaceNote';
    const instruction: ObsidianPatchInstruction | undefined =
      input.mode === 'patchHeading'
        ? {
            targetType: 'heading',
            target: input.target,
            operation: input.operation,
            scope: input.scope ?? 'content',
            content: input.content,
            createTargetIfMissing: input.createTargetIfMissing,
          }
        : input.mode === 'patchFrontmatter'
          ? {
              targetType: 'frontmatter',
              target: input.target,
              operation: input.operation,
              value: input.value,
              createTargetIfMissing: input.createTargetIfMissing,
            }
          : undefined;
    const response = await obsidianRequest(this.config, {
      method: isReplace ? 'PUT' : 'PATCH',
      discardBody: !isReplace,
      path: `/vault/${encodeObsidianPath(path)}`,
      signal,
      headers: {
        'Content-Type': isReplace ? 'text/markdown; charset=utf-8' : 'application/json',
        'If-Match': `"${version}"`,
      },
      body: isReplace ? input.content : JSON.stringify(instruction),
    });
    this.assertStatus(response, isReplace ? 204 : 200, path);
    return {
      ok: true,
      updated: true,
      path,
      version: normalizeObsidianVersion(this.header(response, 'etag')),
    };
  }

  /** Move an existing note to trash using its current revision. */
  async delete(pathInput: string, versionInput: string, signal?: AbortSignal): Promise<ObsidianDeleteSuccess> {
    const path = normalizeObsidianNotePath(pathInput);
    const version = normalizeObsidianVersion(versionInput);
    const response = await obsidianRequest(this.config, {
      method: 'DELETE',
      path: `/vault/${encodeObsidianPath(path)}`,
      signal,
      query: { permanent: 'false' },
      headers: { 'If-Match': `"${version}"` },
    });
    this.assertStatus(response, 204, path);
    return { ok: true, deleted: true, path, permanent: false };
  }

  /** Verify a note exists before opening it in the Obsidian UI. */
  async open(pathInput: string, newLeaf = false, signal?: AbortSignal): Promise<ObsidianOpenSuccess> {
    const path = normalizeObsidianNotePath(pathInput);
    // The plugin's open endpoint creates missing files. Verify first so open
    // never becomes an undocumented create operation.
    const existing = await obsidianRequest(this.config, {
      method: 'GET',
      path: `/vault/${encodeObsidianPath(path)}`,
      headers: { Accept: 'application/vnd.olrapi.document-map+json' },
      maxResponseBytes: MAX_METADATA_RESPONSE_BYTES,
      discardBody: true,
      signal,
    });
    this.assertStatus(existing, 200, path);
    const response = await obsidianRequest(this.config, {
      method: 'POST',
      path: `/open/${encodeObsidianPath(path)}`,
      signal,
      query: { newLeaf },
    });
    this.assertStatus(response, 200, path);
    return { ok: true, opened: true, path, newLeaf };
  }

  private async readResponse(
    path: string,
    heading?: string[],
    scope: ObsidianReadScope = 'content',
    signal?: AbortSignal,
  ): Promise<ObsidianResponse> {
    const suffix = heading?.length ? `/heading/${heading.map(encodeURIComponent).join('/')}` : '';
    const response = await obsidianRequest(this.config, {
      method: 'GET',
      path: `/vault/${encodeObsidianPath(path)}${suffix}`,
      headers: {
        Accept: 'text/markdown',
        ...(heading?.length ? { 'Target-Scope': scope } : {}),
      },
      maxResponseBytes: MAX_READ_RESPONSE_BYTES,
      signal,
    });
    this.assertStatus(response, 200, path);
    return response;
  }

  private header(response: ObsidianResponse, name: string): string | undefined {
    const value = response.headers[name];
    return Array.isArray(value) ? value[0] : value;
  }

  private parseJson<T>(response: ObsidianResponse): T {
    try {
      return JSON.parse(response.body) as T;
    } catch {
      throw new ObsidianClientError('invalid_response', 'Obsidian returned invalid JSON', response.status);
    }
  }

  private assertStatus(
    response: ObsidianResponse,
    expected: number,
    path?: string,
    conflictCode: 'already_exists' | 'revision_conflict' = 'revision_conflict',
  ): void {
    if (response.status === expected) return;
    const code = resolveObsidianStatusError(response.status, conflictCode);
    const message =
      code === 'http_error' ? `Obsidian returned HTTP ${response.status}` : OBSIDIAN_STATUS_ERROR_MESSAGES[code];
    throw new ObsidianClientError(code, message, response.status, path);
  }
}
