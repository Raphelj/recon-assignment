import 'dotenv/config';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import cors from 'cors';
import express from 'express';
import { z } from 'zod';
import { GUARDRAIL_RULES, NORTHWIND_PAGES } from './data/northwind.js';
import { runReconHarness } from './harness/index.js';
import { clearTraces, listTraces } from './harness/store.js';
import { createReconMcpServer } from './mcpServer.js';

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

const evaluateSchema = z.object({
  query: z.string().min(1, 'query is required'),
  user: z.string().optional(),
  role: z.string().optional(),
  client: z.string().optional(),
  dayOfWeek: z.string().optional(),
  context: z.string().optional()
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'recon-api',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim())
  });
});

app.get('/api/policies', (_req, res) => {
  res.json({
    pages: NORTHWIND_PAGES,
    rules: GUARDRAIL_RULES
  });
});

app.get('/api/traces', (_req, res) => {
  res.json({
    traces: listTraces()
  });
});

app.post('/api/evaluate', async (req, res) => {
  const parsed = evaluateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid request body',
      details: parsed.error.flatten()
    });
    return;
  }

  try {
    const trace = await runReconHarness(parsed.data);
    res.status(201).json({ trace });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: message });
  }
});

app.post('/api/traces/clear', (_req, res) => {
  clearTraces();
  res.json({ ok: true });
});

// Streamable HTTP MCP endpoint so any remote AI tool can connect via URL (no cloning needed)
app.all('/mcp', async (req, res) => {
  try {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined
    });
    const mcpServer = createReconMcpServer();
    res.on('close', () => {
      void transport.close();
      void mcpServer.close();
    });
    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    if (!res.headersSent) {
      const message = err instanceof Error ? err.message : 'MCP transport error';
      res.status(500).json({ error: message });
    }
  }
});

app.listen(port, () => {
  console.log(`Recon API listening on http://localhost:${port}`);
  console.log(`Recon Remote MCP endpoint on http://localhost:${port}/mcp`);
});
