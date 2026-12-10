import { describe, expect, it } from 'vitest';

import { buildIntentSelectionPrompt } from './intent-selection.prompt.js';

const MEMORY_CAPABILITY = {
  domain: 'memory',
  description: 'Recall relevant long-term memory.',
} as const;

describe('buildIntentSelectionPrompt', () => {
  it('instructs the probe duty and routes all writes to the automatic background pass', () => {
    const prompt = buildIntentSelectionPrompt(undefined, [MEMORY_CAPABILITY]);

    expect(prompt).toContain('MEMORY RULES');
    expect(prompt).toContain('active growth loop');
    expect(prompt).toContain('ALWAYS-PROBE');
    expect(prompt).toContain('include a Memory recall unit in executionPlan for EVERY request');
    expect(prompt).toContain('AUTOMATIC WRITE');
    expect(prompt).toContain('persisting needs NO classifier instruction');
    expect(prompt).toContain('Never claim you stored something during the turn');
    expect(prompt).not.toContain('memory-partition-remember');
    expect(prompt).not.toContain('memory-cognition-remember');
    expect(prompt).toContain('never replace memory recall with web research');
    expect(prompt).toContain('CONTINUATION');
    expect(prompt).toContain('UPDATE-LOOP');
    expect(prompt).toContain('restating a stored record updates it in place, never duplicates it');
  });

  it('enforces memory lanes and keeps recall availability separate from mutation permission', () => {
    const prompt = buildIntentSelectionPrompt(undefined, [MEMORY_CAPABILITY]);

    expect(prompt).toContain('memory-partition = the OBJECTIVE fact store');
    expect(prompt).toContain('memory-cognition = the SUBJECTIVE profile store');
    expect(prompt).toContain('subjective user data NEVER goes to the partition');
    expect(prompt).toContain('FORGET A FACT OR PREFERENCE');
    expect(prompt).toContain('Recall availability is NOT mutation permission');
    expect(prompt).not.toContain('memory-cognition-delete');
  });

  it('disambiguates familiarity questions from memory questions', () => {
    const prompt = buildIntentSelectionPrompt();

    expect(prompt).toContain('FAMILIARITY QUESTION RULES');
    expect(prompt).toContain('only when the subject is public world knowledge');
  });

  it('includes the role of the classifier', () => {
    const prompt = buildIntentSelectionPrompt();

    expect(prompt).toContain('deterministic intent-classification engine');
    expect(prompt).toContain('output ONLY valid JSON');
    expect(prompt).toContain('contextSummary');
  });

  it('requires verbatim entities so later steps can cite them in standalone queries', () => {
    const prompt = buildIntentSelectionPrompt();

    expect(prompt).toContain('the established topic/entities verbatim');
    expect(prompt).toContain('cite them word-for-word in standalone search queries');
  });

  it('includes the template catalog', () => {
    const prompt = buildIntentSelectionPrompt();

    expect(prompt).toContain('article: default');
    expect(prompt).toContain('describe: default, detailed, concise');
  });

  it('mandates news template for explicit news keywords', () => {
    const prompt = buildIntentSelectionPrompt();

    expect(prompt).toContain('you MUST choose template "news". Never choose "article" for these requests');
    expect(prompt).toContain('"announcements"');
    expect(prompt).toContain('"status"');
    expect(prompt).toContain('It is brief by design');
    expect(prompt).toContain('in-depth coverage belongs to "article"');
  });

  it('omits the legacy tool catalog and tool-selection instructions', () => {
    const prompt = buildIntentSelectionPrompt(undefined, [
      { domain: 'research', description: 'Investigate current facts.' },
      { domain: 'media', description: 'Discover requested media.' },
    ]);

    expect(prompt).not.toContain('TOOL NAME RULES');
    expect(prompt).not.toContain('serperWebSearch');
    expect(prompt).not.toContain('serperImageSearch');
    expect(prompt).toContain('executionPlan is the only representation of additional domain work');
  });

  it('lists multimodal and follow-up rules', () => {
    const prompt = buildIntentSelectionPrompt();

    expect(prompt).toContain('MULTIMODAL RULES');
    expect(prompt).toContain('FOLLOW-UP / REFINEMENT RULES');
    expect(prompt).toContain('needsClarification=true');
    expect(prompt).toContain('MUST be in the language identified by the "language" field');
  });

  it('routes requested media through Media units without provider tool names', () => {
    const prompt = buildIntentSelectionPrompt(undefined, [
      { domain: 'media', description: 'Discover requested media.' },
    ]);

    expect(prompt).toContain('add a Media unit whose task explicitly requests images');
    expect(prompt).toContain('add a Media unit whose task explicitly requests videos');
    expect(prompt).toContain('the response cannot render the requested media');
    expect(prompt).not.toContain('serperVideoSearch');
  });

  it('includes news vs article selection examples', () => {
    const prompt = buildIntentSelectionPrompt();

    expect(prompt).toContain('TEMPLATE SELECTION EXAMPLES');
    expect(prompt).toContain('"What is the latest news on Gaza?"');
    expect(prompt).toContain('template: "news"');
    expect(prompt).toContain('"Write an in-depth report on the Gaza conflict."');
    expect(prompt).toContain('template: "article"');
  });

  it('threads only server-advertised domain capabilities into decomposition', () => {
    const prompt = buildIntentSelectionPrompt(undefined, [
      {
        domain: 'research',
        description: 'Investigate current external facts and sources.',
      },
    ]);

    expect(prompt).toContain('DOMAIN DECOMPOSITION / EXECUTION UNITS');
    expect(prompt).toContain('- research: Investigate current external facts and sources.');
    expect(prompt).toContain('additional domain execution units');
    expect(prompt).toContain('Do not output a tools field');
    expect(prompt).not.toContain('ResearchStepRegistrationService');
  });
});
