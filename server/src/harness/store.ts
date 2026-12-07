import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ReconTrace } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const TRACES_FILE = path.join(DATA_DIR, 'traces.json');

function ensureStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(TRACES_FILE)) {
    fs.writeFileSync(TRACES_FILE, '[]', 'utf-8');
  }
}

export function listTraces(): ReconTrace[] {
  ensureStore();
  try {
    const raw = fs.readFileSync(TRACES_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as ReconTrace[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addTrace(trace: ReconTrace): void {
  const existing = listTraces();
  const updated = [trace, ...existing].slice(0, 100);
  fs.writeFileSync(TRACES_FILE, JSON.stringify(updated, null, 2), 'utf-8');
}

export function clearTraces(): void {
  ensureStore();
  fs.writeFileSync(TRACES_FILE, '[]', 'utf-8');
}
