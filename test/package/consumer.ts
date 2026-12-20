import {
  experiment,
  experimentAsync,
  ExperimentFunction,
  ExperimentAsyncFunction,
  Results
} from 'tzientist';

function logResults(results: Results<[string, number], string>): void {
  if (results.controlFailed || results.candidateFailed) {
    console.warn(results.controlError, results.candidateError);
  }
}

const repeat: ExperimentFunction<[string, number], string> = experiment({
  name: 'consumer sync',
  control: (s: string, i: number): string => s.repeat(i),
  candidate: (s: string, i: number): string => Array(i).fill(s).join(''),
  options: {
    publish: logResults,
    enabled: (s: string, i: number): boolean => s.length > 0 && i > 0
  }
});

const repeatAsync: ExperimentAsyncFunction<[string, number], string> =
  experimentAsync({
    name: 'consumer async',
    control: async (s: string, i: number): Promise<string> => s.repeat(i),
    candidate: async (s: string, i: number): Promise<string> =>
      Array(i).fill(s).join(''),
    options: { publish: logResults, inParallel: false }
  });

export async function run(): Promise<string> {
  return repeat('a', 2) + (await repeatAsync('b', 3));
}
