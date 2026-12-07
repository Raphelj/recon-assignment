# Recon — Northwind Alignment Harness

Recon is an agent harness and MCP server that keeps an engineering team's AI usage aligned with how the company actually works.

Instead of relying on a generic AI assistant that doesn't know internal rules (and tells a new hire like Maya to "just merge to `main`" on a Friday), Recon wraps the LLM in a **4-stage Guardrails pipeline** exposed via **MCP** and an **Inspection UI**.

---

## 1. The Idea & Architecture

**Controlling an LLM ≠ writing a better system prompt.**  
A system prompt is a suggestion; a harness is an execution boundary. Recon treats the LLM as one component inside a deterministic-first pipeline:

1. **Context Retrieval (`server/src/harness/context.ts`)**  
   Matches the engineer's question, touched systems, and day of week against Northwind's internal pages (`server/src/data/northwind.ts`).
2. **Pre-Execution Guardrail Gate (`server/src/harness/guardrails.ts`)** — *Implemented in depth*  
   Evaluates structured company rules *before* the LLM runs, producing an explicit verdict:
   - `BLOCKED_PENDING_SIGNOFF` (e.g., Friday/weekend release without On-Call `@priya` sign-off)
   - `NEEDS_REVIEW` (e.g., Tier-0 `billing` changes or `main` auto-deploy awareness)
   - `ALIGNED`
3. **Grounded LLM Execution (`server/src/harness/llm.ts`)**  
   Calls **Google Gemini** (`GEMINI_API_KEY` — free tier available via Google AI Studio) with the retrieved Northwind pages, triggered rules, and required thinking questions. If no API key is configured, it falls back to a deterministic guardrail response so the demo always runs cleanly.
4. **Post-Generation Alignment Verifier (`server/src/harness/guardrails.ts`)**  
   Inspects the LLM's draft before returning it. If the draft tries to bypass a `BLOCKED_PENDING_SIGNOFF` verdict (e.g., saying "just merge to main" or omitting on-call sign-off), Recon intercepts and enforces the policy gate.

### What I Tried & What I Dropped
- **Tried:** Letting the LLM alone decide whether a Friday merge is safe via prompt instructions.  
  **Dropped:** Pure prompt-based enforcement can still cave under user phrasing ("it's just a tiny fix"). Moving rule matching and post-verification into code guarantees the gate holds.
- **Tried:** Embedding vector search for 4 mock pages.  
  **Dropped:** Overkill for a small mock knowledge base; transparent tag/keyword + signal matching makes it immediately obvious *why* a page and rule fired.

### Key Learnings
- **Prompting alone isn't governance:** Even a well-crafted system prompt can be overridden by conversational phrasing. Separating deterministic pre-checks and post-verification from the LLM call makes policy enforcement reliable and auditable.
- **Blocking without coaching creates friction:** Simply saying "no" frustrates engineers; pairing a `BLOCKED_PENDING_SIGNOFF` verdict with Northwind's exact rule, `@priya`'s handle, and thinking questions turns a gate into a learning moment.
- **MCP transport shapes adoption:** Supporting both stdio (local IDE) and stateless Streamable HTTP (`/mcp`) lets individual developers test locally while giving a 40-person company a zero-setup path via a single hosted URL.

---

## 2. How I Would Approach the Other Two Layers

This implementation builds **Guardrails** in depth. Here is how **Safety** and **Behaviour** fit into the same harness:

- **Safety (Blast-Radius & Action Gating):**  
  Inspect tool calls and git diffs before execution (e.g., detecting `DROP TABLE`, production secrets, or `services/billing` migrations), compute a blast-radius score, and require an out-of-band approval token from `@priya` or CI before allowing an MCP action to proceed.
- **Behaviour (Thinking Partner, Not Autopilot):**  
  Track whether an engineer is repeatedly outsourcing decisions to AI without verification. Shift from direct answers to Socratic checkpoints—asking the engineer to state their rollback plan, expected blast radius, and hypothesis before unlocking the final implementation step.

---

## 3. Running the Project

### Prerequisites
- Node.js 20+ (tested on Node 26)
- Optional: a free `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/)

### Setup & Run
```bash
# 1. Install dependencies
npm install
npm --prefix server install
npm --prefix web install

# 2. Optional: configure Gemini API key
cp .env.example .env
# Add GEMINI_API_KEY=... to .env (or leave blank for deterministic local harness fallback)

# 3. Run the Maya Friday Release CLI demo
npm run test:demo

# 4. Start both the Recon API (http://localhost:3001) and Web UI (http://localhost:5173)
npm run dev
```

### Connecting the Recon MCP Server

Recon supports **both** remote HTTP (no cloning required for employees) and local stdio:

**Option A — Remote Streamable HTTP (Recommended for teams):**  
When `npm run dev` (or `npm --prefix server run start:api`) is running, any MCP-compatible AI tool can connect directly via URL:
```json
{
  "mcpServers": {
    "recon": {
      "url": "http://localhost:3001/mcp"
    }
  }
}
```
*(In production, host the API once at e.g. `https://recon.northwind.internal/mcp` so every employee connects without cloning the repo.)*

**Option B — Local Stdio:**  
Build the server first (`npm run build`), then register `recon-mcp` in **Claude Desktop** or **Cursor** (`mcp.json`):

```json
{
  "mcpServers": {
    "recon": {
      "command": "node",
      "args": ["/path/to/recon-assignment/server/dist/mcp.js"],
      "env": {
        "GEMINI_API_KEY": "your-optional-gemini-key"
      }
    }
  }
}
```

Exposed MCP tools:
- `recon_check_alignment` — runs the 4-stage Recon harness on a query/action and logs a trace visible in the UI.
- `recon_list_policies` — lists Northwind's internal pages and active Guardrail rules.

---

## 4. UI Stack
- **React + Vite + TypeScript + Tailwind CSS**
- **TanStack Query** (`web/src/api/reconApi.ts`) for `/api/health`, `/api/traces`, `/api/policies`, and `/api/evaluate`
- **Zustand** (`web/src/store/reconStore.ts`) for UI selection, filters, and simulator state
- **beUI / beUI Pro** (`web/components.json` configured with `@beui` and `@beui-pro` registries + `motion` animations)

---

## 5. What I'd Do Next
1. **Live GitHub / Slack Integration:** Pull real on-call schedules from PagerDuty/Slack and check PR file diffs automatically instead of relying on user-supplied context.
2. **Semantic Rule Retrieval:** Add embeddings + hybrid search over Notion/Confluence docs as Northwind grows beyond a handful of pages.
3. **Interactive Sign-Off Workflow:** Let `@priya` approve a `BLOCKED_PENDING_SIGNOFF` trace directly from the Recon UI or Slack, unblocking the engineer's MCP session.
