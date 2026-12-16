import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Baseline {
  formatVersion: number;
  generatedAt: string;
  node: string;
  metrics: Record<string, number>;
}

const baselinePath = join(import.meta.dirname, '../../bench/baseline.json');
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')) as Baseline;

if (baseline.formatVersion !== 1) {
  throw new Error(
    `Unsupported baseline format version: ${String(baseline.formatVersion)}`,
  );
}

if (Object.keys(baseline.metrics).length === 0) {
  throw new Error('Baseline has no metrics');
}

console.log(
  `Baseline format OK (${String(Object.keys(baseline.metrics).length)} metrics)`,
);
