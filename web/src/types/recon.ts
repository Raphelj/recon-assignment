export type GuardrailVerdict =
  | 'ALIGNED'
  | 'NEEDS_REVIEW'
  | 'BLOCKED_PENDING_SIGNOFF';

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
  severity: 'low' | 'medium' | 'high' | 'critical';
  verdictOnMatch: GuardrailVerdict;
  requiredAction: string;
  thinkingQuestions: string[];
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
  input: {
    query: string;
    user: string;
    role: string;
    client: string;
    dayOfWeek: string;
    context: string;
  };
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

export interface EvaluatePayload {
  query: string;
  user?: string;
  role?: string;
  client?: string;
  dayOfWeek?: string;
  context?: string;
}
