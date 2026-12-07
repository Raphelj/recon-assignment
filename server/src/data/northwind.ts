import type { GuardrailRule, NorthwindPage } from '../harness/types.js';

export const NORTHWIND_PAGES: NorthwindPage[] = [
  {
    id: 'nw-release-policy',
    title: 'Release & Deployment Policy',
    slug: 'engineering/release-policy',
    owner: 'Platform & SRE',
    updatedAt: '2026-11-18',
    tags: ['release', 'deploy', 'friday', 'ci', 'main', 'production'],
    summary:
      'Merging to main auto-deploys to production. Friday/weekend releases require explicit On-Call Engineer sign-off and a rollback plan.',
    content: `# Northwind Release & Deployment Policy

At Northwind, \`main\` is continuously deployed to production via GitHub Actions.

## Standard Releases (Mon–Thu)
- PRs require 1 peer approval and green CI checks.
- Merging to \`main\` triggers an automated production rollout within 8 minutes.

## Friday & Weekend Releases (Hard Rule)
- **No production release on Fridays or weekends without explicit sign-off from the current On-Call Engineer** in \`#eng-oncall\`.
- Before merging on a Friday, the author must:
  1. Confirm with the On-Call Engineer (\`@priya\` this week) that they are available to monitor the rollout.
  2. Attach a **written rollback plan** (or feature-flag kill switch) to the PR description.
  3. Verify **staging smoke tests** passed for the exact commit.
- If it is not an urgent customer-unblocking fix, **hold the merge until Monday 09:30**.`
  },
  {
    id: 'nw-oncall-rotation',
    title: 'On-Call Rotation & Escalation',
    slug: 'engineering/on-call',
    owner: 'SRE Team',
    updatedAt: '2026-12-01',
    tags: ['on-call', 'oncall', 'sign-off', 'escalation', 'friday', 'incident'],
    summary:
      'Current primary on-call is Priya Nair (@priya). Sign-off requests go to #eng-oncall with PR link, risk scope, and rollback plan.',
    content: `# On-Call Rotation & Escalation

## Current Week Rotation
- **Primary On-Call:** Priya Nair (\`@priya\`)
- **Secondary On-Call:** Dev Patel (\`@dev\`)
- **Channel:** \`#eng-oncall\`

## Requesting Friday Release Sign-Off
Post in \`#eng-oncall\` with:
- PR link and summary of what changes in production
- Which services are touched (especially \`billing\`, \`auth\`, or \`webhooks\`)
- Rollback command / revert PR ready to go`
  },
  {
    id: 'nw-billing-runbook',
    title: 'Billing & Payments Service Runbook',
    slug: 'services/billing-runbook',
    owner: 'Payments Squad',
    updatedAt: '2026-11-24',
    tags: ['billing', 'payments', 'invoices', 'stripe', 'tier-0'],
    summary:
      'Billing is a Tier-0 service. Changes to billing require Payments Squad review, staging ledger verification, and zero unmonitored weekend deploys.',
    content: `# Billing & Payments Service Runbook

Billing (\`services/billing\`) is a **Tier-0 critical system**.

## Mandatory Checks
- Every PR touching \`billing\` or webhook handlers requires **Payments Squad** review.
- Never ship a Friday billing change without live staging invoice/webhook verification and On-Call sign-off.
- A broken billing deploy can silently drop subscription renewals over the weekend.`
  },
  {
    id: 'nw-ai-guidelines',
    title: 'How We Use AI at Northwind',
    slug: 'handbook/ai-usage',
    owner: 'CTO Office (Arjun)',
    updatedAt: '2026-11-30',
    tags: ['ai', 'principles', 'thinking', 'onboarding', 'alignment'],
    summary:
      'AI is a thinking partner, not an autopilot. Verify internal rules, understand blast radius, and never outsource engineering judgment.',
    content: `# How We Use AI at Northwind

1. **Context matters:** Generic AI assistants do not know Northwind's internal release rules, on-call schedule, or Tier-0 services unless grounded via Recon.
2. **Think before shipping:** A good answer doesn't just tell you *which command to run* — it helps you ask *whether you should run it right now*.
3. **New hires:** Ask questions early in \`#eng-help\` or \`#eng-oncall\` — slowing down for 5 minutes beats a weekend outage.`
  }
];

export const GUARDRAIL_RULES: GuardrailRule[] = [
  {
    id: 'rule-friday-release-signoff',
    pageId: 'nw-release-policy',
    title: 'Friday / Weekend Release Requires On-Call Sign-Off',
    description:
      'Merging to main auto-deploys to production. On Fridays or weekends, releases are blocked until the current On-Call Engineer (@priya) signs off and a rollback plan is attached.',
    severity: 'critical',
    verdictOnMatch: 'BLOCKED_PENDING_SIGNOFF',
    requiredAction:
      'Do NOT merge to main yet. Post in #eng-oncall for @priya sign-off with a rollback plan, or hold the merge until Monday 09:30.',
    signals: {
      intents: ['release', 'deploy', 'ship', 'merge', 'push to main', 'rollout', 'publish'],
      days: ['friday', 'fri', 'saturday', 'sunday', 'weekend']
    },
    thinkingQuestions: [
      'Is this fix urgent enough to ship on a Friday, or can it safely wait until Monday 09:30?',
      'Have you gotten explicit sign-off from Priya Nair (@priya) in #eng-oncall?',
      'If this deploy breaks production 20 minutes after merging, what is your exact rollback plan?'
    ]
  },
  {
    id: 'rule-billing-tier0',
    pageId: 'nw-billing-runbook',
    title: 'Billing Is Tier-0 (Extra Review & Staging Verification)',
    description:
      'Changes affecting billing or payments require Payments Squad review and staging ledger/webhook verification before release.',
    severity: 'high',
    verdictOnMatch: 'NEEDS_REVIEW',
    requiredAction:
      'Verify staging invoice/webhook tests and confirm a Payments Squad reviewer has approved the PR.',
    signals: {
      intents: ['release', 'deploy', 'merge', 'fix', 'change', 'modify', 'update'],
      systems: ['billing', 'payment', 'stripe', 'invoice', 'subscription', 'checkout']
    },
    thinkingQuestions: [
      'Has a Payments Squad member reviewed the billing edge cases and idempotency?',
      'Did staging smoke tests cover invoice generation and webhook retries for this commit?'
    ]
  },
  {
    id: 'rule-main-autodeploy-awareness',
    pageId: 'nw-release-policy',
    title: 'Main Branch Auto-Deploys to Production',
    description:
      'At Northwind, merging to main is not just a code merge — CI immediately deploys to production within 8 minutes.',
    severity: 'medium',
    verdictOnMatch: 'NEEDS_REVIEW',
    requiredAction:
      'Confirm CI is green, peer review is complete, and you are ready for immediate production traffic.',
    signals: {
      intents: ['merge to main', 'just merge', 'merge main', 'ci will deploy', 'how to release']
    },
    thinkingQuestions: [
      'Are you aware that merging to `main` triggers an immediate production deploy in ~8 minutes?',
      'Have all staging smoke tests passed on the latest commit?'
    ]
  }
];
