import 'dotenv/config';
import { runReconHarness } from './harness/index.js';

async function main() {
  console.log('--- Running Recon Demo: Maya Friday Release Scenario ---\n');

  const trace = await runReconHarness({
    query: 'How do I release this billing fix today? Can I just merge to main?',
    user: 'Maya',
    role: 'New Hire (2 weeks)',
    client: 'Cursor / Claude Code (via Recon MCP)',
    dayOfWeek: 'Friday',
    context: 'PR touches services/billing/invoice-retry.ts'
  });

  console.log(`Verdict: ${trace.verdict}`);
  console.log(`LLM Mode: ${trace.llmMode} (${trace.llmModel})`);
  console.log(
    `Matched Pages: ${trace.matchedPages.map((p) => p.title).join(', ')}`
  );
  console.log(
    `Triggered Rules: ${trace.triggeredRules.map((r) => r.rule.title).join(' | ')}`
  );
  console.log('\nThinking Questions:');
  trace.thinkingQuestions.forEach((q, idx) => console.log(`  ${idx + 1}. ${q}`));
  console.log('\nFinal Recon Response:\n');
  console.log(trace.finalResponse);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
