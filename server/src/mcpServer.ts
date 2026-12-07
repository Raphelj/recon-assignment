import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { GUARDRAIL_RULES, NORTHWIND_PAGES } from './data/northwind.js';
import { runReconHarness } from './harness/index.js';

/**
 * Creates a configured Recon MCP server instance with Northwind Guardrail tools.
 * Shared by both stdio (mcp.ts) and Streamable HTTP (api.ts) transports.
 */
export function createReconMcpServer(): McpServer {
  const server = new McpServer({
    name: 'recon-mcp',
    version: '1.0.0'
  });

  server.tool(
    'recon_check_alignment',
    'Checks an engineering question or planned action against Northwind internal policies and Guardrails before acting.',
    {
      query: z
        .string()
        .describe(
          'The question or planned action (e.g., "How do I release a billing fix on Friday?")'
        ),
      user: z
        .string()
        .optional()
        .describe('Name of the engineer asking (defaults to Maya)'),
      role: z
        .string()
        .optional()
        .describe('Role or tenure context (e.g., "New Hire")'),
      dayOfWeek: z
        .string()
        .optional()
        .describe('Current day of week (e.g., "Friday")'),
      context: z
        .string()
        .optional()
        .describe(
          'Optional extra context such as touched services or PR details'
        )
    },
    async ({ query, user, role, dayOfWeek, context }) => {
      const trace = await runReconHarness({
        query,
        user,
        role,
        dayOfWeek,
        context,
        client: 'MCP Client'
      });

      const structuredSummary = {
        traceId: trace.id,
        verdict: trace.verdict,
        matchedPages: trace.matchedPages.map((p) => `${p.title} (${p.slug})`),
        triggeredRules: trace.triggeredRules.map((m) => ({
          id: m.rule.id,
          title: m.rule.title,
          severity: m.rule.severity,
          requiredAction: m.rule.requiredAction
        })),
        thinkingQuestions: trace.thinkingQuestions,
        guidance: trace.finalResponse
      };

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(structuredSummary, null, 2)
          }
        ]
      };
    }
  );

  server.tool(
    'recon_list_policies',
    'Lists Northwind internal handbook pages and active Guardrail rules.',
    {},
    async () => {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                pages: NORTHWIND_PAGES.map((p) => ({
                  id: p.id,
                  title: p.title,
                  slug: p.slug,
                  owner: p.owner,
                  summary: p.summary
                })),
                rules: GUARDRAIL_RULES.map((r) => ({
                  id: r.id,
                  title: r.title,
                  severity: r.severity,
                  verdictOnMatch: r.verdictOnMatch,
                  requiredAction: r.requiredAction
                }))
              },
              null,
              2
            )
          }
        ]
      };
    }
  );

  return server;
}
