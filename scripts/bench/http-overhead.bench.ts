import { createServer } from 'node:http';
import autocannon from 'autocannon';
import { Bench } from 'tinybench';

const full = process.argv.includes('--full');

function encodeResponse(): {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
} {
  const payload = JSON.stringify({
    ok: true,
    data: { id: 1, name: 'xnest-kit' },
  });
  return {
    statusCode: 200,
    headers: {
      'content-type': 'application/json',
      'content-length': String(payload.length),
    },
    body: payload,
  };
}

async function runLocalHttp(): Promise<number> {
  const server = createServer((_request, response) => {
    const result = encodeResponse();
    response.writeHead(result.statusCode, result.headers);
    response.end(result.body);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Could not resolve the local benchmark port');
  }

  try {
    const result = await autocannon({
      url: `http://127.0.0.1:${address.port}/`,
      connections: 1,
      duration: 1,
    });
    return result.requests.average;
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

if (full) {
  const opsPerSecond = await runLocalHttp();
  console.log(
    JSON.stringify({
      name: 'http-overhead',
      mode: 'local-http',
      metrics: { 'http-overhead': opsPerSecond },
    }),
  );
} else {
  const bench = new Bench({ time: 50, warmupTime: 10 });
  bench.add('http-overhead-encode', encodeResponse);
  await bench.run();

  const task = bench.tasks[0];
  if (task?.result?.state !== 'completed') {
    throw new Error('HTTP overhead benchmark did not complete');
  }

  console.log(
    JSON.stringify({
      name: 'http-overhead',
      mode: 'smoke',
      metrics: { 'http-overhead': task.result.throughput.mean },
    }),
  );
}
