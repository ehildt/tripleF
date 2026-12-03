import { BadGatewayException, Injectable, Logger } from '@nestjs/common';

import { MemoryHttpTransportService } from './memory-http-transport.service.js';

/**
 * Memory-app Ollama override lane (`/ollama-overrides`). The server uses this
 * internal boundary to synchronize its effective connection when the user
 * enables shared System settings. The dashboard never receives the plaintext
 * keys transported across this internal boundary.
 */
@Injectable()
export class MemoryOllamaOverridesService {
  private readonly logger = new Logger(MemoryOllamaOverridesService.name);

  constructor(private readonly transport: MemoryHttpTransportService) {}

  /**
   * Replace memory's connection and warm-up overrides with the server's
   * effective values. A null key explicitly disables authentication instead
   * of activating memory's environment key. Failure is surfaced before the
   * caller changes its own state, so an unreachable memory app cannot cause
   * a partial server-side edit.
   */
  async updateOverrides(
    host: string,
    apiKey: string | undefined,
    warmUpModels: boolean,
  ): Promise<void> {
    try {
      await this.transport.request(
        `${this.transport.baseUrl}/ollama-overrides`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            host,
            apiKey: apiKey ?? null,
            warmUpModels,
          }),
        },
      );
    } catch (error) {
      this.logger.warn(
        `Memory Ollama synchronization failed: ${error instanceof Error ? error.message : error}`,
      );
      throw new BadGatewayException(
        'Memory Ollama synchronization failed; server settings were not changed',
      );
    }
  }
}
