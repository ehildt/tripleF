import { Injectable } from '@nestjs/common';
import type { VariantName } from '@triplef/agent/schemas';
import { createVariantRequestTool } from '@triplef/agent/tools';
import type { Tool, ToolSet } from 'ai';

import type { HarnessContext } from '../../services/context/harness-context.types.js';
import type { ExecutableToolName } from '../registry/domain-definition.model.js';

import { VISION_DOMAIN_DEFINITION } from './vision.definition.js';

const VARIANT_TOOL_NAMES = {
  grayscale: 'requestGrayscale',
  denoised: 'requestDenoised',
  sharpened: 'requestSharpened',
  clahe: 'requestClahe',
} as const satisfies Record<VariantName, ExecutableToolName>;

/** Constructs only server-enabled Vision preprocessing request tools. */
@Injectable()
export class VisionToolProvider {
  /** Build request tools for variants enabled by the current parent-owned settings. */
  createTools(filters?: HarnessContext['filters']): ToolSet {
    const preprocessing = filters?.preprocessing;
    if (!preprocessing?.enabled) return {};

    const factories: Record<VariantName, () => Tool> = {
      grayscale: () => createVariantRequestTool('grayscale'),
      denoised: () => createVariantRequestTool('denoised'),
      sharpened: () => createVariantRequestTool('sharpened'),
      clahe: () => createVariantRequestTool('clahe'),
    };

    const tools: ToolSet = {};

    for (const variant of Object.keys(VARIANT_TOOL_NAMES) as VariantName[]) {
      if (preprocessing.variants?.[variant] !== true) continue;
      tools[VARIANT_TOOL_NAMES[variant]] = factories[variant]();
    }

    return tools;
  }

  /** Derive available request-tool names from the current settings. */
  getAvailableToolNames(
    filters?: HarnessContext['filters'],
  ): ExecutableToolName[] {
    const tools = this.createTools(filters);
    return VISION_DOMAIN_DEFINITION.tools.filter((name) =>
      Boolean(tools[name]),
    );
  }
}
