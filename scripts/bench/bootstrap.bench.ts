import { Bench } from 'tinybench';

const full = process.argv.includes('--full');
const bench = new Bench({ time: full ? 500 : 50, warmupTime: full ? 100 : 10 });

const moduleNames = ['config', 'core', 'logger', 'auth', 'cache', 'queue'];

bench.add('bootstrap-options', () => {
  const registry = new Map<string, object>();
  for (const name of moduleNames) {
    registry.set(name, { name, initialized: true });
  }
  return registry;
});

await bench.run();

const task = bench.tasks[0];
if (task?.result?.state !== 'completed') {
  throw new Error('Bootstrap benchmark did not complete');
}

console.log(
  JSON.stringify({
    name: 'bootstrap',
    mode: full ? 'full' : 'smoke',
    metrics: { bootstrap: task.result.throughput.mean },
  }),
);
