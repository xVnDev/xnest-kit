import { readFileSync, realpathSync } from 'node:fs';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';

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

const benchDir = join(import.meta.dirname, '../../bench');
const baselinePath = join(benchDir, 'baseline.json');

function resolveCandidatePath(argument: string | undefined): string {
  if (argument === undefined) {
    return baselinePath;
  }

  // Only a plain .json file name inside bench/ is accepted. Reject separators,
  // traversal segments and any other characters that could escape the folder.
  if (
    argument.includes('/') ||
    argument.includes('\\') ||
    argument.includes('\0') ||
    argument === '.' ||
    argument === '..' ||
    !/^[A-Za-z0-9._-]+$/.test(argument) ||
    extname(argument).toLowerCase() !== '.json'
  ) {
    throw new Error('Candidate must be a .json file name inside bench/');
  }

  const candidatePath = resolve(benchDir, argument);
  if (relative(benchDir, candidatePath) !== argument) {
    throw new Error('Candidate path escaped the bench directory');
  }
  return candidatePath;
}

function readJson(path: string, label: string): Baseline {
  const realBenchDir = realpathSync(benchDir);
  const realPath = realpathSync(path);
  const relativePath = relative(realBenchDir, realPath);

  if (
    relativePath.startsWith('..') ||
    isAbsolute(relativePath) ||
    relativePath.includes('/') ||
    relativePath.includes('\\')
  ) {
    throw new Error(`${label} must resolve inside bench/`);
  }

  const data = JSON.parse(readFileSync(realPath, 'utf8')) as Baseline;
  if (data.formatVersion !== 1) {
    throw new Error(
      `Unsupported baseline format version in ${label}: ${String(data.formatVersion)}`,
    );
  }
  if (!data.metrics || Object.keys(data.metrics).length === 0) {
    throw new Error(`No metrics found in ${label}`);
  }
  return data;
}

const candidatePath = resolveCandidatePath(process.argv[2]);
const baseline = readJson(baselinePath, 'baseline.json');
const candidate =
  candidatePath === baselinePath
    ? baseline
    : readJson(candidatePath, relative(benchDir, candidatePath));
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
