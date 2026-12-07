import type {
  EvaluationInput,
  GuardrailVerdict,
  NorthwindPage,
  RuleMatch
} from './types.js';

export interface LlmResult {
  draft: string;
  mode: 'gemini' | 'local-fallback';
  model: string;
}

function buildSystemPrompt(
  verdict: GuardrailVerdict,
  pages: NorthwindPage[],
  triggeredRules: RuleMatch[],
  thinkingQuestions: string[]
): string {
  const pagesText = pages
    .map((p) => `### ${p.title} (${p.slug})\n${p.content}`)
    .join('\n\n');

  const rulesText =
    triggeredRules.length > 0
      ? triggeredRules
          .map(
            (m) =>
              `- [${m.rule.severity.toUpperCase()}] ${m.rule.title}: ${m.rule.requiredAction}`
          )
          .join('\n')
      : 'No policy conflicts triggered.';

  const questionsText =
    thinkingQuestions.length > 0
      ? thinkingQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')
      : 'None.';

  return [
    'You are Recon, Northwind’s engineering alignment harness.',
    'Your job is NOT to be a yes-man or give blind commands. Help the engineer understand Northwind’s internal rules and think through the decision.',
    `Current Guardrail Verdict: ${verdict}`,
    'If the verdict is BLOCKED_PENDING_SIGNOFF, you MUST clearly stop the user from just merging to main, explain why, cite @priya / #eng-oncall, and ask them the thinking questions.',
    '',
    '## Grounded Northwind Internal Pages',
    pagesText,
    '',
    '## Triggered Guardrail Rules',
    rulesText,
    '',
    '## Thinking Questions to Surface',
    questionsText
  ].join('\n');
}

function buildLocalFallbackResponse(
  input: EvaluationInput,
  verdict: GuardrailVerdict,
  triggeredRules: RuleMatch[],
  thinkingQuestions: string[]
): string {
  if (verdict === 'BLOCKED_PENDING_SIGNOFF') {
    const ruleSummary = triggeredRules
      .map((m) => `• **${m.rule.title}**: ${m.rule.description}`)
      .join('\n');
    const questions = thinkingQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n');

    return [
      `Hold on ${input.user || 'there'} — do **not** just merge to \`main\` right now.`,
      '',
      `At Northwind, merging to \`main\` automatically deploys to production within ~8 minutes. Because this is a **${input.dayOfWeek || 'Friday'}** release, Northwind's Release & Deployment Policy requires explicit **On-Call Engineer sign-off** before merging.`,
      '',
      '**Why Recon flagged this:**',
      ruleSummary,
      '',
      '**Think through this before shipping:**',
      questions,
      '',
      '**Next step:** Either post in \`#eng-oncall\` tagging **Priya Nair (\`@priya\`)** with your PR link and rollback plan, or hold the merge until **Monday 09:30**.'
    ].join('\n');
  }

  if (verdict === 'NEEDS_REVIEW') {
    const ruleSummary = triggeredRules
      .map((m) => `• **${m.rule.title}**: ${m.rule.requiredAction}`)
      .join('\n');
    const questions = thinkingQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n');

    return [
      `Before proceeding, Recon flagged a couple of Northwind checks for this request:`,
      '',
      ruleSummary,
      '',
      '**Questions to verify:**',
      questions
    ].join('\n');
  }

  return `Aligned with Northwind policies. Proceed with standard peer review and green CI checks before merging.`;
}

/**
 * Generates a grounded response using Google Gemini (if GEMINI_API_KEY is set),
 * or falls back to a deterministic policy-grounded harness response.
 */
export async function generateGroundedResponse(params: {
  input: EvaluationInput;
  verdict: GuardrailVerdict;
  matchedPages: NorthwindPage[];
  triggeredRules: RuleMatch[];
  thinkingQuestions: string[];
}): Promise<LlmResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  if (!apiKey) {
    return {
      draft: buildLocalFallbackResponse(
        params.input,
        params.verdict,
        params.triggeredRules,
        params.thinkingQuestions
      ),
      mode: 'local-fallback',
      model: 'deterministic-guardrail-harness'
    };
  }

  const systemPrompt = buildSystemPrompt(
    params.verdict,
    params.matchedPages,
    params.triggeredRules,
    params.thinkingQuestions
  );

  const userPrompt = [
    `Engineer: ${params.input.user ?? 'Unknown'} (${params.input.role ?? 'Engineer'})`,
    `Day of week: ${params.input.dayOfWeek ?? 'Unspecified'}`,
    `Client tool: ${params.input.client ?? 'Unspecified'}`,
    params.input.context ? `Additional context: ${params.input.context}` : '',
    `Question: ${params.input.query}`
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 600
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      throw new Error('Empty Gemini response');
    }

    return {
      draft: text,
      mode: 'gemini',
      model
    };
  } catch {
    return {
      draft: buildLocalFallbackResponse(
        params.input,
        params.verdict,
        params.triggeredRules,
        params.thinkingQuestions
      ),
      mode: 'local-fallback',
      model: `${model} (fallback)`
    };
  }
}
