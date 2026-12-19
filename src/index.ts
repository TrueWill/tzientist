export type ExperimentFunction<TParams extends any[], TResult> = (
  ...args: TParams
) => TResult;

export type ExperimentAsyncFunction<
  TParams extends any[],
  TResult
> = ExperimentFunction<TParams, Promise<TResult>>;

export interface Results<TParams extends any[], TResult> {
  experimentName: string;
  experimentArguments: TParams;
  controlResult?: TResult;
  candidateResult?: TResult;
  controlError?: any;
  candidateError?: any;
  /**
   * True if the control threw or rejected. Prefer this to checking
   * `controlError`, since a function can throw a falsy value (even undefined).
   */
  controlFailed?: boolean;
  /**
   * True if the candidate threw or rejected. Prefer this to checking
   * `candidateError`, since a function can throw a falsy value (even undefined).
   */
  candidateFailed?: boolean;
  controlTimeMs?: number;
  candidateTimeMs?: number;
}

export interface Options<TParams extends any[], TResult> {
  publish?: (results: Results<TParams, TResult>) => void;
  enabled?: (...args: TParams) => boolean;
}

export type OptionsSync<TParams extends any[], TResult> = Options<
  TParams,
  TResult
>;

export type OptionsAsync<TParams extends any[], TResult> = Options<
  TParams,
  TResult
> & {
  inParallel?: boolean;
};

function hrtimeToMs(hrtime: [number, number]): number {
  const MS_PER_SEC = 1000;
  const NS_PER_MS = 1e6;
  const [seconds, nanoseconds] = hrtime;
  return seconds * MS_PER_SEC + nanoseconds / NS_PER_MS;
}

function defaultPublish<TParams extends any[], TResult>(
  results: Results<TParams, TResult>
): void {
  if (
    results.candidateResult !== results.controlResult ||
    Boolean(results.controlFailed) !== Boolean(results.candidateFailed)
  ) {
    console.warn(`Experiment ${results.experimentName}: difference found`);
  }
}

const defaultOptionsSync = {
  publish: defaultPublish
};

/**
 * A factory that creates an experiment function.
 *
 * @param name - The name of the experiment, typically for use in publish.
 * @param control - The legacy function you are trying to replace.
 * @param candidate - The new function intended to replace the control.
 * @param [options] - Options for the experiment. You will usually want to specify a publish function.
 * @returns A function that acts like the control while also running the candidate and publishing results.
 */
export function experiment<TParams extends any[], TResult>({
  name,
  control,
  candidate,
  options = defaultOptionsSync
}: {
  name: string;
  control: ExperimentFunction<TParams, TResult>;
  candidate: ExperimentFunction<TParams, TResult>;
  options?: OptionsSync<TParams, TResult>;
}): ExperimentFunction<TParams, TResult> {
  const publish = options.publish || defaultPublish;

  return (...args): TResult => {
    let controlResult: TResult | undefined;
    let candidateResult: TResult | undefined;
    let controlError: unknown;
    let candidateError: unknown;
    let controlFailed = false;
    let candidateFailed = false;
    let controlTimeMs: number;
    let candidateTimeMs: number;
    const isEnabled: boolean = !options.enabled || options.enabled(...args);

    function publishResults(): void {
      if (isEnabled) {
        publish({
          experimentName: name,
          experimentArguments: args,
          controlResult,
          candidateResult,
          controlError,
          candidateError,
          controlFailed,
          candidateFailed,
          controlTimeMs,
          candidateTimeMs
        });
      }
    }

    if (isEnabled) {
      try {
        // Not using bigint version of hrtime for Node 8 compatibility
        const candidateStartTime = process.hrtime();
        candidateResult = candidate(...args);
        candidateTimeMs = hrtimeToMs(process.hrtime(candidateStartTime));
      } catch (e) {
        candidateFailed = true;
        candidateError = e;
      }
    }

    try {
      const controlStartTime = process.hrtime();
      controlResult = control(...args);
      controlTimeMs = hrtimeToMs(process.hrtime(controlStartTime));
    } catch (e) {
      controlFailed = true;
      controlError = e;
      publishResults();
      throw e;
    }

    publishResults();
    return controlResult;
  };
}

async function executeAndTime<TParams extends any[], TResult>(
  controlOrCandidate: ExperimentAsyncFunction<TParams, TResult>,
  args: TParams
): Promise<[TResult, number]> {
  // Not using bigint version of hrtime for Node 8 compatibility
  const startTime = process.hrtime();
  const result = await controlOrCandidate(...args);
  const timeMs = hrtimeToMs(process.hrtime(startTime));
  return [result, timeMs];
}

const defaultOptionsAsync = {
  ...defaultOptionsSync,
  inParallel: true
};

/**
 * A factory that creates an asynchronous experiment function.
 *
 * @param name - The name of the experiment, typically for use in publish.
 * @param control - The legacy async function you are trying to replace.
 * @param candidate - The new async function intended to replace the control.
 * @param [options] - Options for the experiment. You will usually want to specify a publish function.
 * @returns An async function that acts like the control while also running the candidate and publishing results.
 */
export function experimentAsync<TParams extends any[], TResult>({
  name,
  control,
  candidate,
  options = defaultOptionsAsync
}: {
  name: string;
  control: ExperimentAsyncFunction<TParams, TResult>;
  candidate: ExperimentAsyncFunction<TParams, TResult>;
  options?: OptionsAsync<TParams, TResult>;
}): ExperimentAsyncFunction<TParams, TResult> {
  const publish = options.publish ?? defaultOptionsAsync.publish;
  const inParallel = options.inParallel ?? defaultOptionsAsync.inParallel;

  return async (...args): Promise<TResult> => {
    let controlResult: TResult | undefined;
    let candidateResult: TResult | undefined;
    let controlError: unknown;
    let candidateError: unknown;
    let controlFailed = false;
    let candidateFailed = false;
    let controlTimeMs: number | undefined;
    let candidateTimeMs: number | undefined;
    const isEnabled: boolean = !options.enabled || options.enabled(...args);

    function publishResults(): void {
      if (isEnabled) {
        publish({
          experimentName: name,
          experimentArguments: args,
          controlResult,
          candidateResult,
          controlError,
          candidateError,
          controlFailed,
          candidateFailed,
          controlTimeMs,
          candidateTimeMs
        });
      }
    }

    if (isEnabled) {
      const runFunctions = getRunFunctions<TResult>(inParallel);
      [[candidateResult, candidateTimeMs], [controlResult, controlTimeMs]] =
        await runFunctions(
          () =>
            executeAndTime(candidate, args).catch((e) => {
              candidateFailed = true;
              candidateError = e;
              return [undefined, undefined];
            }),
          () =>
            executeAndTime(control, args).catch((e) => {
              controlFailed = true;
              controlError = e;
              return [undefined, undefined];
            })
        );
    } else {
      controlResult = await control(...args).catch((e) => {
        controlFailed = true;
        controlError = e;
        return undefined;
      });
    }

    publishResults();

    if (controlFailed) {
      throw controlError;
    }

    return controlResult!;
  };
}

function getRunFunctions<TResult>(inParallel: boolean) {
  return async (
    function1: () => Promise<[TResult, number] | [undefined, undefined]>,
    function2: () => Promise<[TResult, number] | [undefined, undefined]>
  ) => {
    if (inParallel) {
      return Promise.all([function1(), function2()]);
    }
    return [await function1(), await function2()];
  };
}
