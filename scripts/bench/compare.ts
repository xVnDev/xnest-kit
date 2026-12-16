import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Baseline {
  formatVersion: number;
  generatedAt: string;
  node: string;
  metrics: Record<string, number>;
}

const defaultThreshold = 0.2;
const threshold = Number(
  process.env.BENCH_REGRESSION_THRESHOLD ?? defaultThreshold,
);

if (!Number.isFinite(threshold) || threshold < 0) {
  throw new Error(`Invalid BENCH_REGRESSION_THRESHOLD: ${String(threshold)}`);
}

const baselinePath = join(import.meta.dirname, '../../bench/baseline.json');
const candidatePath = process.argv[2] ?? baselinePath;

function readJson(path: string): Baseline {
  const data = JSON.parse(readFileSync(path, 'utf8')) as Baseline;
  if (data.formatVersion !== 1) {
    throw new Error(
      `Unsupported baseline format version in ${path}: ${String(data.formatVersion)}`,
    );
  }
  if (!data.metrics || Object.keys(data.metrics).length === 0) {
    throw new Error(`No metrics found in ${path}`);
  }
  return data;
}

const baseline = readJson(baselinePath);
const candidate =
  candidatePath === baselinePath ? baseline : readJson(candidatePath);
const regressions: string[] = [];

for (const [name, baselineValue] of Object.entries(baseline.metrics)) {
  const candidateValue = candidate.metrics[name];
  if (typeof candidateValue !== 'number' || !Number.isFinite(candidateValue)) {
    regressions.push(`${name}: missing or non-numeric candidate value`);
    continue;
  }
  if (baselineValue <= 0) {
    regressions.push(`${name}: baseline value must be positive`);
    continue;
  }

  const regression = (baselineValue - candidateValue) / baselineValue;
  if (regression > threshold) {
    regressions.push(
      `${name}: ${(regression * 100).toFixed(1)}% regression (limit ${(threshold * 100).toFixed(1)}%)`,
    );
  }
}

if (regressions.length > 0) {
  console.error(
    `Benchmark regression detected:\n${regressions.map((item) => `- ${item}`).join('\n')}`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `Benchmark comparison passed (${String(Object.keys(baseline.metrics).length)} metrics, limit ${(threshold * 100).toFixed(1)}%)`,
  );
}
