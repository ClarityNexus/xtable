import { performance } from 'node:perf_hooks';

export const benchmark = process.env.RANGE_BENCHMARK === '1';

export function measured(name, operation, advisoryMs) {
  if (!benchmark) return operation();
  for (let index = 0; index < 3; index += 1) operation();
  const samples = [];
  let result;
  for (let index = 0; index < 9; index += 1) {
    const start = performance.now();
    result = operation();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      name,
      samples: 9,
      warmups: 3,
      medianMs: Number(samples[4].toFixed(3)),
      p95Ms: Number(samples[8].toFixed(3)),
      advisoryMs,
      advisoryExceeded: samples[4] > advisoryMs,
    }),
  );
  return result;
}
