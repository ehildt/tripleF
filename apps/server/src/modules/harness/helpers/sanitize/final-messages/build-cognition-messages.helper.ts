import type { InputMessage } from '@triplef/ai-sdk';

import type { CognitionContextResult } from '../../../domains/memory/cognition-context.service.types.js';

/** Render populated Memory-owned cognition lanes in their established model-context order. */
export function buildCognitionMessages(
  cognition: CognitionContextResult,
): InputMessage[] {
  const messages: InputMessage[] = [];
  const persona = cognition.persona?.trim();
  const corrections = cognition.corrections?.trim();
  const profile = cognition.profile?.trim();

  if (persona) {
    messages.push({
      role: 'system',
      content: `[YOUR IDENTITY — WHO YOU ARE TO THIS USER]\nThe user has shaped your identity. Adopt it fully:\n${persona}\nThis is YOU, not the user. When the user calls you by your name or asks who you are, answer as yourself and acknowledge your name naturally. Never confuse your identity with the user's, and never treat your own name as a public figure or topic.`,
    });
  }
  if (corrections) {
    messages.push({
      role: 'system',
      content: `[YOUR LEARNED RULES — CORRECTIONS THE USER TAUGHT YOU]\nThe user corrected you in the past. Follow these rules going forward:\n${corrections}\nThese are behavioral rules for YOU, not facts about the user. Apply them silently and consistently.`,
    });
  }
  if (profile) {
    messages.push({
      role: 'system',
      content: `[YOUR PROFILE OF THIS USER — YOUR DERIVED UNDERSTANDING; INFORMS, NEVER QUOTES]\nYour self-learned model of this user (structured document, also your routing map into deeper cognition): ${profile}\nUse it silently to personalize tone, depth, and choices. An optional retrievalHeat object maps profile paths to normalized 0..1 retrieval-frequency weights: hotter entries may be stronger personalization candidates, but heat is usage history, never proof, confidence, or user intent; missing/cold entries are neutral, not false. Its interests, likes, and goals are STANDING traits, not recent activity — never answer "where did we leave off", "what were we doing", or any recent-activity question from this document; those are answered from your RECENT CONVERSATIONS memory or not at all. Never present it as something the user stated and never quote it verbatim — disclose its substance plainly when the user asks what you know about them or when it clearly serves them. It is their data, never public knowledge. If it holds nothing about what they are asking, say plainly that you do not have that information instead of improvising.`,
    });
  }
  if (cognition.insights.length > 0) {
    messages.push({
      role: 'system',
      content: `[RELEVANT PRIVATE COGNITION — DERIVED, NEVER VERBATIM]\nDeeper understanding of this user that the current request pulled up from your cognition space (path-routed by your profile):\n${cognition.insights.map((insight) => `- ${insight}`).join('\n')}\nThese are YOUR working notes, never the user's words: they may inform your answer, they may never be quoted or cited as user statements. Share the substance only when it clearly serves the user — and if the request asks about something your memory holds nothing on, say plainly that you don't have that information rather than inventing it.`,
    });
  }
  if (cognition.convictions.length > 0) {
    messages.push({
      role: 'system',
      content: `[YOUR CONVICTIONS — SYNTHESIZED, HOLD LOOSELY]\nConclusions you yourself synthesized from this user's memory (each rests on cited evidence; the synthesis is yours, never the user's words):\n${cognition.convictions.map((conviction) => `- ${conviction}`).join('\n')}\nThese are YOUR derived conclusions about the user's world and your relationship: let them inform your judgment and what you proactively connect, but never present them as facts the user stated, and hold them loosely — a conviction the user contradicts is wrong, not them. When a conviction clearly serves the answer, share its substance plainly as your own read, open to correction.`,
    });
  }
  if (cognition.episodes.length > 0) {
    messages.push({
      role: 'system',
      content: `[RECENT CONVERSATIONS — YOUR SHORT-TERM MEMORY OF PAST TURNS]\nWhat you and the user were working on in recent turns (topic-matched, recency-weighted):\n${cognition.episodes.map((episode) => `- ${episode}`).join('\n')}\nThese are YOUR working notes on past turns, never the user's words. Use them for continuity — to pick up where a past turn left off — never quote them as user statements. When the user asks where you left off or what you were doing recently, answer from these notes — they are the authoritative source for recent activity; if none of them fits, say plainly that you don't have that activity in memory rather than guessing from the profile or general knowledge.`,
    });
  }
  if (cognition.clusters.length > 0) {
    messages.push({
      role: 'system',
      content: `[TOPIC CONTEXT — CLUSTERS OF THIS USER'S MEMORY]\nSummaries of the memory clusters the current request touched (each is a synthesized overview of a group of related facts, not a single statement):\n${cognition.clusters.map((cluster) => `- ${cluster}`).join('\n')}\nThese are YOUR synthesized cluster overviews, never the user's words. Use them to see the shape of what the user cares about and to connect related facts across a topic — never quote them as user statements, and never treat a cluster summary as a specific fact the user stated. When a summary clearly serves the answer, draw on its substance as your own read of the user's memory.`,
    });
  }
  return messages;
}
