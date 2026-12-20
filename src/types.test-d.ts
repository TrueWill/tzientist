/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  experiment,
  experimentAsync,
  ExperimentFunction,
  ExperimentAsyncFunction,
  Results
} from './index';

type Equal<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2
    ? true
    : false;

function expectType<T extends true>(_?: T): void {}

const control = (s: string, i: number): boolean => s.length === i;
const asyncControl = async (s: string, i: number): Promise<boolean> =>
  s.length === i;

const sync = experiment({ name: 'sync', control, candidate: control });
expectType<Equal<typeof sync, ExperimentFunction<[string, number], boolean>>>();
expectType<Equal<Parameters<typeof sync>, [string, number]>>();
expectType<Equal<ReturnType<typeof sync>, boolean>>();

const asyncExperiment = experimentAsync({
  name: 'async',
  control: asyncControl,
  candidate: asyncControl
});
expectType<
  Equal<
    typeof asyncExperiment,
    ExperimentAsyncFunction<[string, number], boolean>
  >
>();
expectType<Equal<ReturnType<typeof asyncExperiment>, Promise<boolean>>>();

experiment({
  name: 'callbacks',
  control,
  candidate: control,
  options: {
    enabled: (...args) => {
      expectType<Equal<typeof args, [string, number]>>();
      return true;
    },
    publish: (results) => {
      expectType<Equal<typeof results, Results<[string, number], boolean>>>();
    }
  }
});

experiment({
  name: 'different parameters',
  control,
  // @ts-expect-error candidate parameters must match control
  candidate: (n: number): boolean => n > 0
});

experiment({
  name: 'different result',
  control,
  // @ts-expect-error candidate result must match control
  candidate: (s: string): string => s
});

experimentAsync({
  name: 'sync functions',
  // @ts-expect-error experimentAsync requires Promise-returning functions
  control,
  candidate: asyncControl
});

experimentAsync({
  name: 'inParallel async',
  control: asyncControl,
  candidate: asyncControl,
  options: { inParallel: false }
});

experiment({
  name: 'inParallel sync',
  control,
  candidate: control,
  // @ts-expect-error inParallel is only an async option
  options: { inParallel: false }
});

expectType<Equal<Results<[], number>['controlFailed'], boolean | undefined>>();
expectType<
  Equal<Results<[], number>['candidateFailed'], boolean | undefined>
>();
