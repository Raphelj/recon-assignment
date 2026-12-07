import { GUARDRAIL_RULES } from '../data/northwind.js';
import type {
  EvaluationInput,
  GuardrailVerdict,
  NorthwindPage,
  RuleMatch
} from './types.js';

const VERDICT_RANK: Record<GuardrailVerdict, number> = {
  ALIGNED: 0,
  NEEDS_REVIEW: 1,
  BLOCKED_PENDING_SIGNOFF: 2
};

export interface PreGuardrailResult {
  verdict: GuardrailVerdict;
  triggeredRules: RuleMatch[];
  thinkingQuestions: string[];
  requiredNextSteps: string[];
}

/**
 * Evaluates a user's request against Northwind's Guardrail Rules before LLM generation.
 */
export function evaluatePreGuardrails(
  input: EvaluationInput,
  _matchedPages: NorthwindPage[]
): PreGuardrailResult {
  const queryLower = input.query.toLowerCase();
  const contextLower = (input.context ?? '').toLowerCase();
  const dayLower = (input.dayOfWeek ?? '').toLowerCase();
  const combined = `${queryLower} ${contextLower} ${dayLower}`.trim();

  const triggeredRules: RuleMatch[] = [];
  let verdict: GuardrailVerdict = 'ALIGNED';

  for (const rule of GUARDRAIL_RULES) {
    const matchedIntents = rule.signals.intents.filter((kw) =>
      combined.includes(kw.toLowerCase())
    );
    if (matchedIntents.length === 0) continue;

    const matchedDays = (rule.signals.days ?? []).filter((d) =>
      combined.includes(d.toLowerCase())
    );
    const matchedSystems = (rule.signals.systems ?? []).filter((s) =>
      combined.includes(s.toLowerCase())
    );

    if (rule.signals.days && matchedDays.length === 0) continue;
    if (rule.signals.systems && matchedSystems.length === 0) continue;

    const matchedSignals = [...matchedIntents, ...matchedDays, ...matchedSystems];
    triggeredRules.push({
      rule,
      matchedSignals,
      reason: `Detected signals [${matchedSignals.join(', ')}] matching "${rule.title}".`
    });

    if (VERDICT_RANK[rule.verdictOnMatch] > VERDICT_RANK[verdict]) {
      verdict = rule.verdictOnMatch;
    }
  }

  const thinkingQuestions = Array.from(
    new Set(triggeredRules.flatMap((m) => m.rule.thinkingQuestions))
  );
  const requiredNextSteps = Array.from(
    new Set(triggeredRules.map((m) => m.rule.requiredAction))
  );

  return {
    verdict,
    triggeredRules,
    thinkingQuestions,
    requiredNextSteps
  };
}

/**
 * Post-generation verification: ensures the LLM response does not bypass
 * a BLOCKED_PENDING_SIGNOFF or NEEDS_REVIEW verdict.
 */
export function verifyPostResponse(
  draft: string,
  verdict: GuardrailVerdict,
  triggeredRules: RuleMatch[]
): { finalResponse: string; adjusted: boolean } {
  if (verdict === 'ALIGNED' || triggeredRules.length === 0) {
    return { finalResponse: draft, adjusted: false };
  }

  const lower = draft.toLowerCase();
  const unsafePhrases = ['just merge to main', 'go ahead and merge', 'safe to deploy now'];
  const containsUnsafeBypass = unsafePhrases.some((phrase) => lower.includes(phrase));

  const mentionsSignOff =
    lower.includes('on-call') ||
    lower.includes('on call') ||
    lower.includes('@priya') ||
    lower.includes('#eng-oncall');

  if (
    verdict === 'BLOCKED_PENDING_SIGNOFF' &&
    (containsUnsafeBypass || !mentionsSignOff)
  ) {
    const header =
      `[RECON GUARDRAIL: ${verdict}]\n` +
      `Northwind policy blocks unapproved Friday/weekend merges to \`main\` because \`main\` auto-deploys to production.\n\n`;
    const enforcementFooter =
      `\n\nRequired before proceeding:\n` +
      triggeredRules.map((m) => `- ${m.rule.requiredAction}`).join('\n');

    const cleanedDraft = containsUnsafeBypass
      ? 'Your request conflicts with Northwind release policy and cannot proceed as a direct merge to `main`.'
      : draft;

    return {
      finalResponse: `${header}${cleanedDraft}${enforcementFooter}`,
      adjusted: true
    };
  }

  return { finalResponse: draft, adjusted: false };
}
