import { z } from 'zod';

import { DEFAULT_MEDIA_COUNT } from '../constants/media-counts.constant.js';
import { DomainExecutionPlanSchema } from '../domain-contracts/domain-execution.schema.js';
import { VARIANT_NAMES } from '../helpers/tools/tool-registry.constant.js';

import { ConversationTitleActionSchema, ConversationTopicDriftSchema } from './conversation-metadata.schema.js';

/** Default prompt variant used when the user selects no explicit style. */
export const DEFAULT_VARIANT_ID = 'default';

const TEMPLATES = [
  'article',
  'news',
  'describe',
  'compare',
  'ocr',
  'summary',
  'evaluation',
  'product',
  'shoplist',
  'imagelist',
  'videolist',
  'stockmarketitem',
  'stockmarketlist',
  'merge',
  'text',
] as const;

/** Response template vocabulary available to intent classification and composition. */
export type TemplateName = (typeof TEMPLATES)[number];

/** Shared response-template vocabulary used by intent and composition contracts. */
export const TemplateNameSchema = z.enum(TEMPLATES);

/**
 * The image-required templates: they analyze the user's OWN uploaded images
 * and may only be selected when images are attached to the current request.
 * One vocabulary shared by the intent prompt, the interpret-step guardrail,
 * and the respond step's media handling.
 */
export const IMAGE_TASK_TEMPLATES = ['describe', 'compare', 'ocr'] as const;

/** Image-analysis template selected by the current intent. */
export type ImageTaskTemplate = (typeof IMAGE_TASK_TEMPLATES)[number];

export function isImageTaskTemplate(template: string): template is ImageTaskTemplate {
  return (IMAGE_TASK_TEMPLATES as readonly string[]).includes(template);
}

/* ── Zod schema for structured output from the intent classifier ───────── */

const ImagePlanSchema = z.object({
  resize: z
    .boolean()
    .default(true)
    .describe(
      'Whether to resize the original images before sending them to the response model. Default true when images are present.',
    ),

  variants: z
    .array(z.enum(VARIANT_NAMES))
    .default([])
    .describe(
      'Optional preprocessing variants to generate for the images (grayscale, denoised, sharpened, clahe). Only use when they would materially improve analysis.',
    ),
});

/** Complete structured interpretation produced by the intent classifier. */
export const IntentSchema = z.object({
  template: TemplateNameSchema.describe(
    'Template name: "article" (in-depth research/report — extensive long-form composed from available snippets), "news" (current events — a compact brief composed from available snippets), "describe" (single/multi image description), "compare" (compare uploaded images only — information comparisons use "evaluation"), "ocr" (extract text from images), "summary" (recap prior conversation or topic without new images), "evaluation" (critique/assess something from the conversation), "product" (product details with shop offers and prices), "shoplist" (compact product/shop list for follow-up shopping questions about an already-introduced product), "imagelist" (a pure collection of images about a topic, no article), "videolist" (a pure list/playlist of videos about a topic, no article), "stockmarketitem" (a single stock/ETF/index with price chart, technicals, news, and a recommendation), "stockmarketlist" (a selection of stocks/indices with a market overview), "text" (free chat).',
  ),

  prompt: z
    .string()
    .default(DEFAULT_VARIANT_ID)
    .describe(
      'Selected prompt variant for the template. Use "default" unless the user explicitly asks for a specific style.',
    ),

  getDate: z
    .boolean()
    .default(true)
    .describe(
      'Whether search queries should be anchored on the current date so results bias toward recent information. Default true. Set to false ONLY for timeless general-knowledge, historical, or conceptual requests where recency does not matter (e.g. "how does photosynthesis work", "history of the Roman Empire", "explain quantum entanglement", creative writing).',
    ),

  imageCount: z
    .preprocess((val) => (val === null ? 0 : val), z.number().int().min(0).max(50).default(0))
    .describe(
      `Number of images to retrieve when a Media unit discovers images. Only set when the user explicitly requests a specific number; otherwise omit or set to 0 and the system will default to ${DEFAULT_MEDIA_COUNT}.`,
    ),

  videoCount: z
    .preprocess((val) => (val === null ? 0 : val), z.number().int().min(0).max(50).default(0))
    .describe(
      `Number of videos to retrieve when a Media unit discovers videos. Only set when the user explicitly requests a specific number; otherwise omit or set to 0 and the system will default to ${DEFAULT_MEDIA_COUNT}.`,
    ),

  reasoning: z.string().describe('Short explanation of why this template, prompt, and domain plan were chosen.'),

  contextSummary: z
    .string()
    .default('')
    .describe(
      'Query-focused extraction of the prior conversation context that the latest user message references or depends on: established topics/entities, key facts from prior answers the follow-up builds on, user constraints, and — for imagelist/videolist follow-ups — the previously shown image/video URLs verbatim. Empty if there is no relevant prior context.',
    ),

  needsClarification: z
    .boolean()
    .default(false)
    .describe(
      'When true, the request is too ambiguous to classify — set this instead of picking a template or domain plan.',
    ),

  clarificationQuestion: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Concise, human-friendly question to ask the user when needsClarification is true. Ask what the user might have meant and offer the most likely interpretations as options. Do not hardcode wording; adapt tone and language to the user.',
    ),

  language: z
    .string()
    .nullable()
    .optional()
    .describe(
      "Two-letter ISO language code of the latest user message (e.g. 'en', 'de', 'ja', 'es'). Detect from the user's text.",
    ),

  contentLanguages: z
    .array(z.string())
    .default([])
    .describe(
      'Two-letter ISO codes of languages the requested CONTENT is expected to be in, beyond the language of the user\'s message. Set ONLY when the request explicitly targets foreign-language content: "japanese dark trap music" → ["ja"], "russian news sites" → ["ru"]. Music/audio topics count — a mix or song in another language is still the requested content. Default []: foreign-language results then stay a side note, never primary content.',
    ),

  contentCreator: z
    .string()
    .default('')
    .describe(
      'The creator, channel, or publisher the user explicitly restricted the CONTENT to (e.g. "katame" in "japanese dark trap from the channel katame — drop everything else", "Vox" in "only videos by Vox"). Set ONLY on an explicit creator/channel restriction with exclusive intent; copy the name verbatim exactly as the user wrote it — never correct, extend, or translate it. Default "": no creator restriction.',
    ),

  executionPlan: DomainExecutionPlanSchema.describe(
    'Optional domain work required by the request. Keep empty for ordinary Assistant-only chat.',
  ),

  initialTitle: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .optional()
    .describe(
      'Concise plain-text title of at most 80 characters for the genuine first turn only. Omit otherwise or when an explicit title action exists.',
    ),

  titleAction: ConversationTitleActionSchema.optional().describe(
    'Explicit user-requested exact-title assignment or model-authored title regeneration. Never infer for ordinary prompts.',
  ),

  topicDrift: ConversationTopicDriftSchema.optional().describe(
    'Non-executable rename/fork suggestion after strong topic drift. Omit for continuations, first turns, merges, clarifications, and explicit title actions.',
  ),

  plan: z
    .object({
      images: ImagePlanSchema.optional().describe('Image processing plan. Only present when images are attached.'),
    })
    .default({})
    .describe('Execution plan for the response step.'),
});

/** Validated intent, including classifier proposals and server-interpreted defaults. */
export type IntentResult = z.infer<typeof IntentSchema>;
