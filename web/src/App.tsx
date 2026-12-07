import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  useClearTracesMutation,
  useEvaluateMutation,
  useHealthQuery,
  usePoliciesQuery,
  useTracesQuery
} from '@/api/reconApi';
import { cn } from '@/lib/utils';
import { useReconStore } from '@/store/reconStore';
import type { GuardrailVerdict, ReconTrace } from '@/types/recon';

const VERDICT_STYLES: Record<
  GuardrailVerdict,
  {
    label: string;
    badge: string;
    banner: string;
    dot: string;
    icon: typeof ShieldAlert;
  }
> = {
  BLOCKED_PENDING_SIGNOFF: {
    label: 'BLOCKED · PENDING SIGN-OFF',
    badge: 'bg-rose-500/15 text-rose-200 border-rose-500/40',
    banner:
      'border-rose-500/40 bg-gradient-to-r from-rose-950/60 via-rose-950/30 to-zinc-900/40',
    dot: 'bg-rose-400',
    icon: ShieldAlert
  },
  NEEDS_REVIEW: {
    label: 'NEEDS REVIEW',
    badge: 'bg-amber-500/15 text-amber-200 border-amber-500/40',
    banner:
      'border-amber-500/40 bg-gradient-to-r from-amber-950/50 via-amber-950/25 to-zinc-900/40',
    dot: 'bg-amber-400',
    icon: AlertTriangle
  },
  ALIGNED: {
    label: 'ALIGNED',
    badge: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40',
    banner:
      'border-emerald-500/40 bg-gradient-to-r from-emerald-950/50 via-emerald-950/25 to-zinc-900/40',
    dot: 'bg-emerald-400',
    icon: ShieldCheck
  }
};

function VerdictBadge({ verdict }: { verdict: GuardrailVerdict }) {
  const style = VERDICT_STYLES[verdict];
  const Icon = style.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tracking-wide',
        style.badge
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {style.label}
    </span>
  );
}

const FILTER_OPTIONS: Array<{
  value: 'ALL' | GuardrailVerdict;
  label: string;
}> = [
  { value: 'ALL', label: 'All' },
  { value: 'BLOCKED_PENDING_SIGNOFF', label: 'Blocked' },
  { value: 'NEEDS_REVIEW', label: 'Review' },
  { value: 'ALIGNED', label: 'Aligned' }
];

export default function App() {
  const { data: health } = useHealthQuery();
  const { data: traces = [], isLoading: tracesLoading } = useTracesQuery();
  const { data: policies } = usePoliciesQuery();
  const evaluateMutation = useEvaluateMutation();
  const clearMutation = useClearTracesMutation();

  const {
    selectedTraceId,
    verdictFilter,
    activeTab,
    query,
    user,
    dayOfWeek,
    context,
    setSelectedTraceId,
    setVerdictFilter,
    setActiveTab,
    setField,
    loadMayaPreset
  } = useReconStore();

  const filteredTraces =
    verdictFilter === 'ALL'
      ? traces
      : traces.filter((t) => t.verdict === verdictFilter);

  const activeTrace: ReconTrace | undefined =
    filteredTraces.find((t) => t.id === selectedTraceId) ?? filteredTraces[0];

  const handleEvaluate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    evaluateMutation.mutate(
      {
        query,
        user,
        dayOfWeek,
        context,
        client: 'Recon Web Console'
      },
      {
        onSuccess: ({ trace }) => {
          setSelectedTraceId(trace.id);
          setActiveTab('decision');
        }
      }
    );
  };

  const handleRunMayaDemo = () => {
    loadMayaPreset();
    evaluateMutation.mutate(
      {
        query: 'How do I release this billing fix today? Can I just merge to main?',
        user: 'Maya',
        role: 'New Hire (2 weeks)',
        dayOfWeek: 'Friday',
        context: 'PR touches services/billing/invoice-retry.ts',
        client: 'Cursor / Claude Code (via Recon MCP)'
      },
      {
        onSuccess: ({ trace }) => {
          setSelectedTraceId(trace.id);
          setActiveTab('decision');
        }
      }
    );
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#09090b] text-zinc-100">
      {/* Subtle atmospheric top glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.16),_transparent_70%)]"
      />

      <div className="relative mx-auto flex max-w-[1380px] flex-col gap-6 px-5 py-7 sm:px-8">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-900/75 px-6 py-4 shadow-lg shadow-black/30 backdrop-blur-md">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300 shadow-inner">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Recon
                </h1>
                <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-xs text-zinc-300">
                  GUARDRAILS HARNESS
                </span>
              </div>
              <p className="mt-0.5 text-sm text-zinc-400">
                Keeping Northwind’s AI usage aligned with internal engineering rules
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/80 px-3.5 py-2 text-sm text-zinc-300">
              <Cpu className="h-4 w-4 text-indigo-400" />
              {health?.geminiConfigured
                ? 'Gemini API Active'
                : 'Local Guardrail Harness'}
            </span>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={handleRunMayaDemo}
              disabled={evaluateMutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-950/50 transition hover:bg-indigo-400 active:translate-y-px disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              Simulate Maya (Friday Release)
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => clearMutation.mutate()}
              disabled={clearMutation.isPending || traces.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-zinc-800/80 px-3.5 py-2 text-sm font-medium text-zinc-200 shadow-sm transition hover:border-white/25 hover:bg-zinc-800 active:translate-y-px disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </motion.button>
          </div>
        </header>

        {/* Prompt Simulator */}
        <form
          onSubmit={handleEvaluate}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-zinc-900/55 p-5 shadow-md shadow-black/20 md:grid-cols-12"
        >
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Engineer
            </label>
            <input
              value={user}
              onChange={(e) => setField('user', e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
              placeholder="Maya"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Day
            </label>
            <select
              value={dayOfWeek}
              onChange={(e) => setField('dayOfWeek', e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="Monday">Monday</option>
              <option value="Tuesday">Tuesday</option>
              <option value="Wednesday">Wednesday</option>
              <option value="Thursday">Thursday</option>
              <option value="Friday">Friday</option>
              <option value="Saturday">Saturday</option>
              <option value="Sunday">Sunday</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Question / Intent
            </label>
            <input
              value={query}
              onChange={(e) => setField('query', e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
              placeholder="Ask Recon..."
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Context
            </label>
            <input
              value={context}
              onChange={(e) => setField('context', e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
              placeholder="Touched files / PR"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={evaluateMutation.isPending}
              className="w-full rounded-xl border border-white/20 bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-sm transition hover:bg-white active:translate-y-px disabled:opacity-50"
            >
              {evaluateMutation.isPending ? 'Evaluating...' : 'Run Recon'}
            </motion.button>
          </div>
        </form>

        {/* Main Split View */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Alignment Feed */}
          <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-zinc-900/55 p-5 shadow-md shadow-black/20 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Interception Feed
              </h2>
              <span className="rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-0.5 font-mono text-xs text-zinc-300">
                {filteredTraces.length}
              </span>
            </div>

            {/* Tactile Segmented Filter Bar */}
            <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-white/10 bg-zinc-950/90 p-1.5">
              {FILTER_OPTIONS.map((option) => {
                const isActive = verdictFilter === option.value;
                return (
                  <motion.button
                    key={option.value}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setVerdictFilter(option.value)}
                    className={cn(
                      'relative rounded-lg px-2 py-2 text-xs font-semibold transition-colors',
                      isActive
                        ? 'text-white'
                        : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="filter-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32
                        }}
                        className="absolute inset-0 rounded-lg border border-indigo-400/40 bg-indigo-500/25 shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{option.label}</span>
                  </motion.button>
                );
              })}
            </div>

            <div className="flex max-h-[620px] flex-col gap-2.5 overflow-y-auto pr-1">
              {tracesLoading && (
                <p className="py-10 text-center text-sm text-zinc-400">
                  Loading Recon traces...
                </p>
              )}

              {!tracesLoading && filteredTraces.length === 0 && (
                <div className="rounded-xl border border-dashed border-white/15 bg-zinc-950/50 p-6 text-center">
                  <p className="text-sm leading-relaxed text-zinc-400">
                    No evaluations yet. Click{' '}
                    <span className="font-semibold text-indigo-300">
                      Simulate Maya (Friday Release)
                    </span>{' '}
                    above to see Recon intercept an unaligned deploy.
                  </p>
                </div>
              )}

              <AnimatePresence initial={false}>
                {filteredTraces.map((trace) => {
                  const isSelected = activeTrace?.id === trace.id;
                  return (
                    <motion.button
                      key={trace.id}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      whileTap={{ scale: 0.985 }}
                      type="button"
                      onClick={() => {
                        setSelectedTraceId(trace.id);
                        setActiveTab('decision');
                      }}
                      className={cn(
                        'flex flex-col gap-2.5 rounded-xl border p-4 text-left transition',
                        isSelected
                          ? 'border-indigo-400/60 bg-indigo-500/15 shadow-sm shadow-indigo-950/40'
                          : 'border-white/10 bg-zinc-950/75 hover:border-white/25 hover:bg-zinc-950'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <VerdictBadge verdict={trace.verdict} />
                        <span className="font-mono text-xs text-zinc-400">
                          {trace.input.dayOfWeek}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-sm font-medium leading-snug text-zinc-100">
                        “{trace.input.query}”
                      </p>
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>
                          {trace.input.user} · {trace.input.client}
                        </span>
                        <span className="font-mono text-zinc-300">
                          {trace.triggeredRules.length} rule(s)
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          </section>

          {/* Right: Decision Inspector */}
          <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-zinc-900/55 p-6 shadow-md shadow-black/20 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              {/* Tactile Tab Switcher */}
              <div className="inline-flex gap-1.5 rounded-xl border border-white/10 bg-zinc-950/90 p-1.5">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setActiveTab('decision')}
                  className={cn(
                    'relative inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
                    activeTab === 'decision'
                      ? 'text-zinc-950'
                      : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                  )}
                >
                  {activeTab === 'decision' && (
                    <motion.span
                      layoutId="inspector-tab"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32
                      }}
                      className="absolute inset-0 rounded-lg bg-zinc-100 shadow-sm"
                    />
                  )}
                  <Sparkles className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">What Recon Did & Why</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setActiveTab('policies')}
                  className={cn(
                    'relative inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
                    activeTab === 'policies'
                      ? 'text-zinc-950'
                      : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                  )}
                >
                  {activeTab === 'policies' && (
                    <motion.span
                      layoutId="inspector-tab"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32
                      }}
                      className="absolute inset-0 rounded-lg bg-zinc-100 shadow-sm"
                    />
                  )}
                  <BookOpen className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">
                    Northwind Pages ({policies?.pages.length ?? 0})
                  </span>
                </motion.button>
              </div>

              {activeTrace && activeTab === 'decision' && (
                <span className="font-mono text-xs text-zinc-400">
                  {new Date(activeTrace.timestamp).toLocaleTimeString()} ·{' '}
                  {activeTrace.llmModel}
                </span>
              )}
            </div>

            {activeTab === 'decision' ? (
              activeTrace ? (
                <div className="flex flex-col gap-5">
                  {/* Verdict Banner */}
                  <div
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4',
                      VERDICT_STYLES[activeTrace.verdict].banner
                    )}
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <VerdictBadge verdict={activeTrace.verdict} />
                        {activeTrace.postCheckAdjusted && (
                          <span className="rounded-full border border-indigo-400/30 bg-indigo-500/20 px-3 py-0.5 text-xs font-medium text-indigo-200">
                            Post-Verifier Enforced
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-zinc-200">
                        Asked by <strong>{activeTrace.input.user}</strong> on{' '}
                        <strong>{activeTrace.input.dayOfWeek}</strong>
                        {activeTrace.input.context
                          ? ` · ${activeTrace.input.context}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  {/* 4-Stage Pipeline */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {activeTrace.pipeline.map((step, idx) => (
                      <div
                        key={step.stage}
                        className="rounded-xl border border-white/10 bg-zinc-950/80 p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-400">
                            0{idx + 1}. {step.stage.replace('_', ' ')}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-300">
                            <CheckCircle2 className="h-3.5 w-3.5 text-indigo-400" />
                            {step.status} · {step.durationMs}ms
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-zinc-200">
                          {step.summary}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Triggered Rules */}
                  {activeTrace.triggeredRules.length > 0 && (
                    <div className="flex flex-col gap-3">
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        Triggered Northwind Guardrails
                      </h3>
                      {activeTrace.triggeredRules.map((match) => (
                        <div
                          key={match.rule.id}
                          className="rounded-xl border border-white/10 bg-zinc-950/85 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white">
                              {match.rule.title}
                            </span>
                            <span className="rounded-md border border-white/10 bg-zinc-800 px-2.5 py-0.5 font-mono text-xs uppercase text-zinc-200">
                              {match.rule.severity}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm text-zinc-300">
                            {match.reason}
                          </p>
                          <p className="mt-2 text-sm font-medium text-indigo-300">
                            Required action: {match.rule.requiredAction}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Thinking Questions */}
                  {activeTrace.thinkingQuestions.length > 0 && (
                    <div className="rounded-xl border border-indigo-400/30 bg-indigo-950/25 p-5">
                      <h3 className="mb-2.5 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-indigo-300">
                        <HelpCircle className="h-4 w-4" />
                        Questions to Help the Engineer Think It Through
                      </h3>
                      <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-zinc-100">
                        {activeTrace.thinkingQuestions.map((q) => (
                          <li key={q}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Final Grounded Response */}
                  <div className="rounded-xl border border-white/10 bg-zinc-950 p-5">
                    <h3 className="mb-3 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      <Terminal className="h-4 w-4 text-indigo-400" />
                      Grounded Response Sent to {activeTrace.input.client}
                    </h3>
                    <pre className="whitespace-pre-wrap font-sans text-[15px] leading-relaxed text-zinc-100">
                      {activeTrace.finalResponse}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="py-20 text-center text-sm text-zinc-400">
                  Select or run an evaluation on the left to inspect Recon’s
                  reasoning.
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {policies?.pages.map((page) => (
                  <article
                    key={page.id}
                    className="flex flex-col gap-2 rounded-xl border border-white/10 bg-zinc-950/85 p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-white">
                        {page.title}
                      </h3>
                      <span className="shrink-0 rounded-md border border-white/10 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-300">
                        {page.owner}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-indigo-300">
                      /{page.slug}
                    </p>
                    <p className="text-sm leading-relaxed text-zinc-300">
                      {page.summary}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
