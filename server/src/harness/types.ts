export type GuardrailVerdict =
  | 'ALIGNED'
  | 'NEEDS_REVIEW'
  | 'BLOCKED_PENDING_SIGNOFF';

export type Severity = 'low' | 'medium' | 'high' | 'critical';

export interface NorthwindPage {
  id: string;
  title: string;
  slug: string;
  owner: string;
  updatedAt: string;
  tags: string[];
  summary: string;
  content: string;
}

export interface GuardrailRule {
  id: string;
  pageId: string;
  title: string;
  description: string;
  severity: Severity;
  verdictOnMatch: GuardrailVerdict;
  requiredAction: string;
  /** Keywords/signals that indicate this rule may apply */
  signals: {
    intents: string[];
    days?: string[];
    systems?: string[];
  };
  thinkingQuestions: string[];
}

export interface EvaluationInput {
  query: string;
  user?: string;
  role?: string;
  client?: string;
  dayOfWeek?: string;
  context?: string;
}

export interface RuleMatch {
  rule: GuardrailRule;
  matchedSignals: string[];
  reason: string;
}

export interface PipelineStepLog {
  stage:
    | 'context_retrieval'
    | 'guardrail_gate'
    | 'llm_execution'
    | 'post_verification';
  status: 'passed' | 'flagged' | 'blocked' | 'adjusted';
  summary: string;
  durationMs: number;
}

export interface ReconTrace {
  id: string;
  timestamp: string;
  input: Required<EvaluationInput>;
  matchedPages: Pick<NorthwindPage, 'id' | 'title' | 'slug' | 'owner' | 'summary'>[];
  triggeredRules: RuleMatch[];
  verdict: GuardrailVerdict;
  llmMode: 'gemini' | 'local-fallback';
  llmModel: string;
  thinkingQuestions: string[];
  requiredNextSteps: string[];
  rawDraftResponse: string;
  finalResponse: string;
  postCheckAdjusted: boolean;
  pipeline: PipelineStepLog[];
}
