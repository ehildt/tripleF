import { FinanceResultDataDescriptor } from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Finance definition for EODHD instruments, market data, news, and chart references. */
export const FINANCE_DOMAIN_DEFINITION = {
  domain: 'finance',
  role: 'FinanceAssistant',
  description:
    'Research market instruments, quotes, history, and financial news.',
  activation: 'classifier',
  produces: [FinanceResultDataDescriptor],
  enablingTools: [
    'eodhdSearch',
    'eodhdQuote',
    'eodhdHistory',
    'eodhdTechnical',
    'eodhdIntraday',
    'eodhdNews',
    'eodhdFundamentals',
  ],
  tools: [
    'eodhdSearch',
    'eodhdQuote',
    'eodhdHistory',
    'eodhdTechnical',
    'eodhdIntraday',
    'eodhdNews',
    'eodhdFundamentals',
  ],
  execution: { maxSteps: 1, parallelEligible: true },
  sideEffects: { mode: 'read-only', destructive: 'forbidden' },
} as const satisfies DomainDefinition;
