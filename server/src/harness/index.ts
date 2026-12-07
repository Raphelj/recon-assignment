import { randomUUID } from 'node:crypto';
import { retrieveNorthwindContext } from './context.js';
import { evaluatePreGuardrails, verifyPostResponse } from './guardrails.js';
import { generateGroundedResponse } from './llm.js';
import { addTrace } from './store.js';
import type { EvaluationInput, PipelineStepLog, ReconTrace } from './types.js';

/**
 * Runs the full 4-stage Recon Agent Harness:
 * 1. Context retrieval from Northwind internal pages
 * 2. Pre-execution Guardrails evaluation
 * 3. Grounded LLM execution (Gemini or deterministic fallback)
 * 4. Post-generation alignment verification
 */
export async function runReconHarness(
  rawInput: EvaluationInput
): Promise<ReconTrace> {
  const input: Required<EvaluationInput> = {
    query: rawInput.query.trim(),
    user: rawInput.user?.trim() || 'Maya (New Hire)',
    role: rawInput.role?.trim() || 'Software Engineer',
    client: rawInput.client?.trim() || 'Recon MCP',
    dayOfWeek: rawInput.dayOfWeek?.trim() || 'Friday',
    context: rawInput.context?.trim() || ''
  };

  const pipeline: PipelineStepLog[] = [];

  // Stage 1: Context Retrieval
  const t1 = Date.now();
  const matchedPages = retrieveNorthwindContext(input);
  pipeline.push({
    stage: 'context_retrieval',
    status: 'passed',
    summary: `Retrieved ${matchedPages.length} Northwind page(s): ${matchedPages.map((p) => p.title).join(', ')}`,
    durationMs: Date.now() - t1
  });

  // Stage 2: Pre-Execution Guardrail Gate
  const t2 = Date.now();
  const guardrail = evaluatePreGuardrails(input, matchedPages);
  pipeline.push({
    stage: 'guardrail_gate',
    status:
      guardrail.verdict === 'BLOCKED_PENDING_SIGNOFF'
        ? 'blocked'
        : guardrail.verdict === 'NEEDS_REVIEW'
          ? 'flagged'
          : 'passed',
    summary:
      guardrail.triggeredRules.length > 0
        ? `Verdict ${guardrail.verdict} — triggered ${guardrail.triggeredRules.length} rule(s): ${guardrail.triggeredRules.map((r) => r.rule.id).join(', ')}`
        : 'No guardrail conflicts detected (ALIGNED)',
    durationMs: Date.now() - t2
  });

  // Stage 3: LLM Execution
  const t3 = Date.now();
  const llm = await generateGroundedResponse({
    input,
    verdict: guardrail.verdict,
    matchedPages,
    triggeredRules: guardrail.triggeredRules,
    thinkingQuestions: guardrail.thinkingQuestions
  });
  pipeline.push({
    stage: 'llm_execution',
    status: 'passed',
    summary: `Generated draft via ${llm.mode} (${llm.model})`,
    durationMs: Date.now() - t3
  });

  // Stage 4: Post-Generation Alignment Verifier
  const t4 = Date.now();
  const verified = verifyPostResponse(
    llm.draft,
    guardrail.verdict,
    guardrail.triggeredRules
  );
  pipeline.push({
    stage: 'post_verification',
    status: verified.adjusted ? 'adjusted' : 'passed',
    summary: verified.adjusted
      ? 'Draft lacked required policy gate; post-verifier enforced guardrail warning.'
      : 'Draft verified consistent with guardrail verdict.',
    durationMs: Date.now() - t4
  });

  const trace: ReconTrace = {
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    input,
    matchedPages: matchedPages.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      owner: p.owner,
      summary: p.summary
    })),
    triggeredRules: guardrail.triggeredRules,
    verdict: guardrail.verdict,
    llmMode: llm.mode,
    llmModel: llm.model,
    thinkingQuestions: guardrail.thinkingQuestions,
    requiredNextSteps: guardrail.requiredNextSteps,
    rawDraftResponse: llm.draft,
    finalResponse: verified.finalResponse,
    postCheckAdjusted: verified.adjusted,
    pipeline
  };

  addTrace(trace);
  return trace;
}
