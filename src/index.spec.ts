import * as scientist from './index';

const falsyValues = [
  { label: 'undefined', value: undefined },
  { label: 'null', value: null },
  { label: '0', value: 0 },
  { label: "''", value: '' },
  { label: 'false', value: false }
];

function catchError(fn: () => unknown): { thrown: boolean; error?: unknown } {
  try {
    fn();
    return { thrown: false };
  } catch (error) {
    return { thrown: true, error };
  }
}

describe('experiment', () => {
  const publishMock: jest.Mock<void, [scientist.Results<any[], any>]> = jest.fn<
    void,
    [scientist.Results<any[], any>]
  >();

  afterEach(() => {
    publishMock.mockClear();
  });

  describe('when functions are equivalent', () => {
    function sum(a: number, b: number): number {
      return a + b;
    }

    function sum2(a: number, b: number): number {
      return b + a;
    }

    it('should return result', () => {
      const experiment = scientist.experiment({
        name: 'equivalent1',
        control: sum,
        candidate: sum2,
        options: {
          publish: publishMock
        }
      });

      const result: number = experiment(1, 2);

      expect(result).toBe(3);
    });

    it('should publish results', () => {
      const experiment = scientist.experiment({
        name: 'equivalent2',
        control: sum,
        candidate: sum2,
        options: {
          publish: publishMock
        }
      });

      experiment(1, 2);

      expect(publishMock.mock.calls.length).toBe(1);
      const results = publishMock.mock.calls[0][0];
      expect(results.experimentName).toBe('equivalent2');
      expect(results.experimentArguments).toEqual([1, 2]);
      expect(results.controlResult).toBe(3);
      expect(results.candidateResult).toBe(3);
      expect(results.controlError).toBeUndefined();
      expect(results.candidateError).toBeUndefined();
      expect(results.controlTimeMs).toBeDefined();
      expect(results.controlTimeMs).toBeGreaterThan(0);
      expect(results.candidateTimeMs).toBeDefined();
      expect(results.candidateTimeMs).toBeGreaterThan(0);
    });
  });

  describe('when function results differ', () => {
    function ctrl(s: string): string {
      return `Ctrl+${s}`;
    }

    function candi(s: string): string {
      return s;
    }

    it('should return result of control', () => {
      const experiment = scientist.experiment({
        name: 'differ1',
        control: ctrl,
        candidate: candi,
        options: {
          publish: publishMock
        }
      });

      const result: string = experiment('C');

      expect(result).toBe('Ctrl+C');
    });

    it('should publish results', () => {
      const experiment = scientist.experiment({
        name: 'differ2',
        control: ctrl,
        candidate: candi,
        options: {
          publish: publishMock
        }
      });

      experiment('C');

      expect(publishMock.mock.calls.length).toBe(1);
      const results = publishMock.mock.calls[0][0];
      expect(results.experimentName).toBe('differ2');
      expect(results.experimentArguments).toEqual(['C']);
      expect(results.controlResult).toBe('Ctrl+C');
      expect(results.candidateResult).toBe('C');
      expect(results.controlError).toBeUndefined();
      expect(results.candidateError).toBeUndefined();
      expect(results.controlTimeMs).toBeDefined();
      expect(results.controlTimeMs).toBeGreaterThan(0);
      expect(results.candidateTimeMs).toBeDefined();
      expect(results.candidateTimeMs).toBeGreaterThan(0);
    });
  });

  describe('when candidate throws', () => {
    function ctrl(): string {
      return 'Everything is under control';
    }

    function candi(): string {
      throw new Error("Candy I can't let you go");
    }

    it('should return result of control', () => {
      const experiment = scientist.experiment({
        name: 'throw1',
        control: ctrl,
        candidate: candi,
        options: {
          publish: publishMock
        }
      });

      const result: string = experiment();

      expect(result).toBe('Everything is under control');
    });

    it('should publish results', () => {
      const experiment = scientist.experiment({
        name: 'throw2',
        control: ctrl,
        candidate: candi,
        options: {
          publish: publishMock
        }
      });

      experiment();

      expect(publishMock.mock.calls.length).toBe(1);
      const results = publishMock.mock.calls[0][0];
      expect(results.experimentName).toBe('throw2');
      expect(results.experimentArguments).toEqual([]);
      expect(results.controlResult).toBe('Everything is under control');
      expect(results.candidateResult).toBeUndefined();
      expect(results.controlError).toBeUndefined();
      expect(results.candidateError).toBeDefined();
      expect(results.candidateError.message).toBe("Candy I can't let you go");
      expect(results.controlTimeMs).toBeDefined();
      expect(results.controlTimeMs).toBeGreaterThan(0);
      expect(results.candidateTimeMs).toBeUndefined();
    });
  });

  describe('when control throws', () => {
    function ctrl(): string {
      throw new Error('Kaos!');
    }

    function candi(): string {
      return 'Kane';
    }

    it('should throw', () => {
      const experiment = scientist.experiment({
        name: 'cthrow1',
        control: ctrl,
        candidate: candi,
        options: {
          publish: publishMock
        }
      });

      expect(() => experiment()).toThrow('Kaos!');
    });

    it('should publish results', () => {
      const experiment = scientist.experiment({
        name: 'cthrow2',
        control: ctrl,
        candidate: candi,
        options: {
          publish: publishMock
        }
      });

      try {
        experiment();
      } catch {
        // swallow error
      }

      expect(publishMock.mock.calls.length).toBe(1);
      const results = publishMock.mock.calls[0][0];
      expect(results.experimentName).toBe('cthrow2');
      expect(results.experimentArguments).toEqual([]);
      expect(results.controlResult).toBeUndefined();
      expect(results.candidateResult).toBe('Kane');
      expect(results.controlError).toBeDefined();
      expect(results.controlError.message).toBe('Kaos!');
      expect(results.candidateError).toBeUndefined();
      expect(results.controlTimeMs).toBeUndefined();
      expect(results.candidateTimeMs).toBeDefined();
      expect(results.candidateTimeMs).toBeGreaterThan(0);
    });
  });

  describe('when both throw', () => {
    function ctrl(): string {
      throw new Error('Kaos!');
    }

    function candi(): string {
      throw new Error("Candy I can't let you go");
    }

    it('should throw control error', () => {
      const experiment = scientist.experiment({
        name: 'bothrow1',
        control: ctrl,
        candidate: candi,
        options: {
          publish: publishMock
        }
      });

      expect(() => experiment()).toThrow('Kaos!');
    });

    it('should publish results', () => {
      const experiment = scientist.experiment({
        name: 'bothrow2',
        control: ctrl,
        candidate: candi,
        options: {
          publish: publishMock
        }
      });

      try {
        experiment();
      } catch {
        // swallow error
      }

      expect(publishMock.mock.calls.length).toBe(1);
      const results = publishMock.mock.calls[0][0];
      expect(results.experimentName).toBe('bothrow2');
      expect(results.experimentArguments).toEqual([]);
      expect(results.controlResult).toBeUndefined();
      expect(results.candidateResult).toBeUndefined();
      expect(results.controlError).toBeDefined();
      expect(results.controlError.message).toBe('Kaos!');
      expect(results.candidateError).toBeDefined();
      expect(results.candidateError.message).toBe("Candy I can't let you go");
      expect(results.controlTimeMs).toBeUndefined();
      expect(results.candidateTimeMs).toBeUndefined();
    });
  });

  describe('when enabled option is specified', () => {
    const candidateMock: jest.Mock<string, [string]> = jest.fn<
      string,
      [string]
    >();

    afterEach(() => {
      candidateMock.mockClear();
    });

    describe('when control does not throw', () => {
      function ctrl(s: string): string {
        return `Ctrl+${s}`;
      }

      describe('when enabled returns false', () => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        function enabled(_: string): boolean {
          return false;
        }

        it('should not run candidate', () => {
          const experiment = scientist.experiment({
            name: 'disabled1',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          experiment('C');

          expect(candidateMock.mock.calls.length).toBe(0);
        });

        it('should return result of control', () => {
          const experiment = scientist.experiment({
            name: 'disabled2',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          const result: string = experiment('C');

          expect(result).toBe('Ctrl+C');
        });

        it('should not publish results', () => {
          const experiment = scientist.experiment({
            name: 'disabled3',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          experiment('C');

          expect(publishMock.mock.calls.length).toBe(0);
        });
      });

      describe('when enabled returns true', () => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        function enabled(_: string): boolean {
          return true;
        }

        it('should run candidate', () => {
          const experiment = scientist.experiment({
            name: 'enabled1',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          experiment('C');

          expect(candidateMock.mock.calls.length).toBe(1);
        });

        it('should return result of control', () => {
          const experiment = scientist.experiment({
            name: 'enabled2',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          const result: string = experiment('C');

          expect(result).toBe('Ctrl+C');
        });

        it('should publish results', () => {
          const experiment = scientist.experiment({
            name: 'enabled3',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          experiment('C');

          expect(publishMock.mock.calls.length).toBe(1);
        });
      });

      describe('when enabled function specified', () => {
        it('should pass experiment params to enabled', () => {
          const enabledMock: jest.Mock<boolean, [string]> = jest
            .fn<boolean, [string]>()
            .mockReturnValue(false);

          const experiment = scientist.experiment({
            name: 'paramsToEnabled',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled: enabledMock
            }
          });

          experiment('myparam');

          expect(enabledMock.mock.calls.length).toBe(1);
          expect(enabledMock.mock.calls[0][0]).toBe('myparam');
        });
      });
    });

    describe('when control throws', () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      function ctrl(_: string): string {
        throw new Error('Kaos!');
      }

      describe('when enabled returns false', () => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        function enabled(_: string): boolean {
          return false;
        }

        it('should throw', () => {
          const experiment = scientist.experiment({
            name: 'disabledthrow1',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          expect(() => experiment('C')).toThrow('Kaos!');
        });

        it('should not run candidate', () => {
          const experiment = scientist.experiment({
            name: 'disabledthrow2',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          try {
            experiment('C');
          } catch {
            // swallow error
          }

          expect(candidateMock.mock.calls.length).toBe(0);
        });

        it('should not publish results', () => {
          const experiment = scientist.experiment({
            name: 'disabledthrow3',
            control: ctrl,
            candidate: candidateMock,
            options: {
              publish: publishMock,
              enabled
            }
          });

          try {
            experiment('C');
          } catch {
            // swallow error
          }

          expect(publishMock.mock.calls.length).toBe(0);
        });
      });
    });
  });

  describe('when default options are used', () => {
    function ctrl(): number {
      return 1;
    }

    function candi(): number {
      return 2;
    }

    let consoleSpy: jest.SpyInstance;

    beforeEach(() => {
      consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    describe('when no options are specified', () => {
      it('should use sensible defaults', () => {
        const experiment = scientist.experiment({
          name: 'no1',
          control: ctrl,
          candidate: candi
        });

        experiment();

        expect(consoleSpy.mock.calls.length).toBe(1);
        expect(consoleSpy.mock.calls[0][0]).toBe(
          'Experiment no1: difference found'
        );
      });
    });

    describe('when only publish option is specified', () => {
      it('should enable experiment', () => {
        const experiment = scientist.experiment({
          name: 'opt1',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock
          }
        });

        experiment();

        expect(publishMock.mock.calls.length).toBe(1);
        const results = publishMock.mock.calls[0][0];
        expect(results.controlResult).toBe(1);
        expect(results.candidateResult).toBe(2);
      });
    });

    describe('when only enabled option is specified', () => {
      it('should use default publish', () => {
        const experiment = scientist.experiment({
          name: 'opt2',
          control: ctrl,
          candidate: candi,
          options: {
            enabled: (): boolean => true
          }
        });

        experiment();

        expect(consoleSpy.mock.calls.length).toBe(1);
        expect(consoleSpy.mock.calls[0][0]).toBe(
          'Experiment opt2: difference found'
        );
      });

      it('should respect enabled', () => {
        const candidateMock: jest.Mock<number, []> = jest.fn<number, []>();

        const experiment = scientist.experiment({
          name: 'opt3',
          control: ctrl,
          candidate: candidateMock,
          options: {
            enabled: (): boolean => false
          }
        });

        experiment();

        expect(consoleSpy.mock.calls.length).toBe(0);
        expect(candidateMock.mock.calls.length).toBe(0);
      });
    });

    describe('when control throws but candidate does not', () => {
      function ctrlThrows(): number {
        throw new Error('Control error');
      }

      function candiSucceeds(): number {
        return 42;
      }

      it('should warn about difference', () => {
        const experiment = scientist.experiment({
          name: 'controlThrowsOnly',
          control: ctrlThrows,
          candidate: candiSucceeds
        });

        expect(() => experiment()).toThrow('Control error');

        expect(consoleSpy.mock.calls.length).toBe(1);
        expect(consoleSpy.mock.calls[0][0]).toBe(
          'Experiment controlThrowsOnly: difference found'
        );
      });
    });

    describe('when control throws and candidate returns undefined', () => {
      function ctrlThrows(): undefined {
        throw new Error('Control error');
      }

      function candiReturnsUndefined(): undefined {
        return undefined;
      }

      it('should warn about difference due to control error', () => {
        const experiment = scientist.experiment({
          name: 'controlErrorOnly',
          control: ctrlThrows,
          candidate: candiReturnsUndefined
        });

        expect(() => experiment()).toThrow('Control error');

        expect(consoleSpy.mock.calls.length).toBe(1);
        expect(consoleSpy.mock.calls[0][0]).toBe(
          'Experiment controlErrorOnly: difference found'
        );
      });
    });

    describe('when candidate throws and control returns undefined', () => {
      function ctrlReturnsUndefined(): undefined {
        return undefined;
      }

      function candiThrows(): undefined {
        throw new Error('Candidate error');
      }

      it('should warn about difference due to candidate error', () => {
        const experiment = scientist.experiment({
          name: 'candidateErrorOnly',
          control: ctrlReturnsUndefined,
          candidate: candiThrows
        });

        const result = experiment();

        expect(result).toBeUndefined();
        expect(consoleSpy.mock.calls.length).toBe(1);
        expect(consoleSpy.mock.calls[0][0]).toBe(
          'Experiment candidateErrorOnly: difference found'
        );
      });
    });

    describe.each(falsyValues)(
      'when control throws $label and candidate returns undefined',
      ({ value }) => {
        it('should warn about difference due to control error', () => {
          const experiment = scientist.experiment({
            name: 'falsyControlError',
            control: (): undefined => {
              throw value;
            },
            candidate: (): undefined => undefined
          });

          expect(() => experiment()).toThrow();

          expect(consoleSpy.mock.calls.length).toBe(1);
          expect(consoleSpy.mock.calls[0][0]).toBe(
            'Experiment falsyControlError: difference found'
          );
        });
      }
    );

    describe.each(falsyValues)(
      'when candidate throws $label and control returns undefined',
      ({ value }) => {
        it('should warn about difference due to candidate error', () => {
          const experiment = scientist.experiment({
            name: 'falsyCandidateError',
            control: (): undefined => undefined,
            candidate: (): undefined => {
              throw value;
            }
          });

          experiment();

          expect(consoleSpy.mock.calls.length).toBe(1);
          expect(consoleSpy.mock.calls[0][0]).toBe(
            'Experiment falsyCandidateError: difference found'
          );
        });
      }
    );

    describe('when both functions return equal values', () => {
      it('should not warn', () => {
        const experiment = scientist.experiment({
          name: 'defaultEqual',
          control: (): number => 1,
          candidate: (): number => 1
        });

        experiment();

        expect(consoleSpy).not.toHaveBeenCalled();
      });
    });

    describe('when both functions throw', () => {
      it('should not warn', () => {
        const experiment = scientist.experiment({
          name: 'defaultBothThrow',
          control: (): number => {
            throw new Error('Control error');
          },
          candidate: (): number => {
            throw new Error('Candidate error');
          }
        });

        expect(() => experiment()).toThrow('Control error');

        expect(consoleSpy).not.toHaveBeenCalled();
      });
    });
  });

  describe.each(falsyValues)('when control throws $label', ({ value }) => {
    const experiment = scientist.experiment({
      name: 'falsyThrow',
      control: (): string => {
        throw value;
      },
      candidate: (): string => 'Kane',
      options: { publish: publishMock }
    });

    it('should throw the same value', () => {
      expect(catchError(experiment)).toEqual({ thrown: true, error: value });
    });

    it('should publish the control error', () => {
      catchError(experiment);

      expect(publishMock.mock.calls.length).toBe(1);
      const results = publishMock.mock.calls[0][0];
      expect(results).toHaveProperty('controlError', value);
      expect(results.controlFailed).toBe(true);
      expect(results.candidateFailed).toBe(false);
    });
  });

  describe.each(falsyValues)('when candidate throws $label', ({ value }) => {
    it('should publish the candidate error', () => {
      const experiment = scientist.experiment({
        name: 'falsyCandidateThrow',
        control: (): string => 'Ctrl',
        candidate: (): string => {
          throw value;
        },
        options: { publish: publishMock }
      });

      experiment();

      expect(publishMock.mock.calls.length).toBe(1);
      const results = publishMock.mock.calls[0][0];
      expect(results).toHaveProperty('candidateError', value);
      expect(results.candidateFailed).toBe(true);
      expect(results.controlFailed).toBe(false);
    });
  });

  describe('when neither function throws', () => {
    it('should report no failures and keep error properties', () => {
      const experiment = scientist.experiment({
        name: 'noErrors',
        control: (): string => 'Ctrl',
        candidate: (): string => 'Candi',
        options: { publish: publishMock }
      });

      experiment();

      const results = publishMock.mock.calls[0][0];
      expect(results.controlFailed).toBe(false);
      expect(results.candidateFailed).toBe(false);
      expect(Object.keys(results)).toEqual(
        expect.arrayContaining(['controlError', 'candidateError'])
      );
    });
  });

  describe('when run', () => {
    it('should run candidate before control', () => {
      const events: string[] = [];
      const experiment = scientist.experiment({
        name: 'syncOrder',
        control: (): void => {
          events.push('control');
        },
        candidate: (): void => {
          events.push('candidate');
        },
        options: { publish: publishMock }
      });

      experiment();

      expect(events).toEqual(['candidate', 'control']);
    });
  });

  describe('when there are multiple arguments', () => {
    it('should pass them unchanged to every function', () => {
      const obj = { key: 'value' };
      const control = jest.fn((s: string, i: number, o: object) => s + i + o);
      const candidate = jest.fn((s: string, i: number, o: object) => s + i + o);
      const enabled = jest.fn(
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        (_s: string, _i: number, _o: object): boolean => true
      );
      const experiment = scientist.experiment({
        name: 'syncArgs',
        control,
        candidate,
        options: { publish: publishMock, enabled }
      });

      experiment('a', 1, obj);

      const expectedArgs = ['a', 1, obj];
      expect(control).toHaveBeenCalledWith(...expectedArgs);
      expect(candidate).toHaveBeenCalledWith(...expectedArgs);
      expect(enabled).toHaveBeenCalledWith(...expectedArgs);
      const results = publishMock.mock.calls[0][0];
      expect(results.experimentArguments).toEqual(expectedArgs);
      expect(results.experimentArguments[2]).toBe(obj);
    });
  });

  describe('when publish throws', () => {
    const publishError = new Error('Publish error');
    const throwingPublish = (): void => {
      throw publishError;
    };

    it('should throw the publish error instead of returning', () => {
      const experiment = scientist.experiment({
        name: 'publishThrows',
        control: (): string => 'Ctrl',
        candidate: (): string => 'Candi',
        options: { publish: throwingPublish }
      });

      expect(catchError(experiment)).toEqual({
        thrown: true,
        error: publishError
      });
    });

    it('should throw the publish error instead of the control error', () => {
      const experiment = scientist.experiment({
        name: 'publishThrowsControlThrows',
        control: (): string => {
          throw new Error('Kaos!');
        },
        candidate: (): string => 'Candi',
        options: { publish: throwingPublish }
      });

      expect(catchError(experiment)).toEqual({
        thrown: true,
        error: publishError
      });
    });
  });

  describe('when enabled throws', () => {
    it('should throw without running either function', () => {
      const control = jest.fn((): string => 'Ctrl');
      const candidate = jest.fn((): string => 'Candi');
      const experiment = scientist.experiment({
        name: 'enabledThrows',
        control,
        candidate,
        options: {
          publish: publishMock,
          enabled: (): boolean => {
            throw new Error('Enabled error');
          }
        }
      });

      expect(() => experiment()).toThrow('Enabled error');

      expect(control).not.toHaveBeenCalled();
      expect(candidate).not.toHaveBeenCalled();
      expect(publishMock).not.toHaveBeenCalled();
    });
  });
});

describe('experimentAsync', () => {
  const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));

  function logEvents<T>(
    events: string[],
    label: string,
    result: T
  ): () => Promise<T> {
    return async () => {
      events.push(`${label} start`);
      await sleep(10);
      events.push(`${label} end`);
      return result;
    };
  }

  describe.each([
    { inParallel: undefined },
    { inParallel: true },
    { inParallel: false }
  ])('when inParallel is $inParallel', ({ inParallel }) => {
    describe('when functions are equivalent', () => {
      const publishMock: jest.Mock<
        void,
        [scientist.Results<[number, number], number>]
      > = jest.fn<void, [scientist.Results<[number, number], number>]>();

      afterEach(() => {
        publishMock.mockClear();
      });

      async function sum(a: number, b: number): Promise<number> {
        await sleep(250);
        return a + b;
      }

      async function sum2(a: number, b: number): Promise<number> {
        await sleep(125);
        return b + a;
      }

      it('should await result', async () => {
        const experiment = scientist.experimentAsync({
          name: 'async equivalent1',
          control: sum,
          candidate: sum2,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        const result: number = await experiment(1, 2);

        expect(result).toBe(3);
      });

      it('should publish results', async () => {
        const experiment = scientist.experimentAsync({
          name: 'async equivalent2',
          control: sum,
          candidate: sum2,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        await experiment(1, 2);

        expect(publishMock.mock.calls.length).toBe(1);
        const results = publishMock.mock.calls[0][0];
        expect(results.experimentName).toBe('async equivalent2');
        expect(results.experimentArguments).toEqual([1, 2]);
        expect(results.controlResult).toBe(3);
        expect(results.candidateResult).toBe(3);
        expect(results.controlError).toBeUndefined();
        expect(results.candidateError).toBeUndefined();
        expect(results.controlTimeMs).toBeDefined();
        expect(results.controlTimeMs).toBeGreaterThan(0);
        expect(results.candidateTimeMs).toBeDefined();
        expect(results.candidateTimeMs).toBeGreaterThan(0);
      });
    });

    describe('when function results differ', () => {
      const publishMock: jest.Mock<
        void,
        [scientist.Results<[string], string>]
      > = jest.fn<void, [scientist.Results<[string], string>]>();

      afterEach(() => {
        publishMock.mockClear();
      });

      async function ctrl(s: string): Promise<string> {
        await sleep(250);
        return `Ctrl+${s}`;
      }

      async function candi(s: string): Promise<string> {
        await sleep(125);
        return s;
      }

      it('should await result of control', async () => {
        const experiment = scientist.experimentAsync({
          name: 'async differ1',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        const result: string = await experiment('C');

        expect(result).toBe('Ctrl+C');
      });

      it('should publish results', async () => {
        const experiment = scientist.experimentAsync({
          name: 'async differ2',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        await experiment('C');

        expect(publishMock.mock.calls.length).toBe(1);
        const results = publishMock.mock.calls[0][0];
        expect(results.experimentName).toBe('async differ2');
        expect(results.experimentArguments).toEqual(['C']);
        expect(results.controlResult).toBe('Ctrl+C');
        expect(results.candidateResult).toBe('C');
        expect(results.controlError).toBeUndefined();
        expect(results.candidateError).toBeUndefined();
        expect(results.controlTimeMs).toBeDefined();
        expect(results.controlTimeMs).toBeGreaterThan(0);
        expect(results.candidateTimeMs).toBeDefined();
        expect(results.candidateTimeMs).toBeGreaterThan(0);
      });
    });

    describe('when candidate rejects', () => {
      const publishMock: jest.Mock<void, [scientist.Results<[], string>]> =
        jest.fn<void, [scientist.Results<[], string>]>();

      afterEach(() => {
        publishMock.mockClear();
      });

      async function ctrl(): Promise<string> {
        await sleep(125);
        return 'Everything is under control';
      }

      async function candi(): Promise<string> {
        return Promise.reject(new Error("Candy I can't let you go"));
      }

      it('should await result of control', async () => {
        const experiment = scientist.experimentAsync({
          name: 'async throw1',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        const result: string = await experiment();

        expect(result).toBe('Everything is under control');
      });

      it('should publish results', async () => {
        const experiment = scientist.experimentAsync({
          name: 'async throw2',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        await experiment();

        expect(publishMock.mock.calls.length).toBe(1);
        const results = publishMock.mock.calls[0][0];
        expect(results.experimentName).toBe('async throw2');
        expect(results.experimentArguments).toEqual([]);
        expect(results.controlResult).toBe('Everything is under control');
        expect(results.candidateResult).toBeUndefined();
        expect(results.controlError).toBeUndefined();
        expect(results.candidateError).toBeDefined();
        expect(results.candidateError.message).toBe("Candy I can't let you go");
        expect(results.controlTimeMs).toBeDefined();
        expect(results.controlTimeMs).toBeGreaterThan(0);
        expect(results.candidateTimeMs).toBeUndefined();
      });
    });

    describe('when control rejects', () => {
      const publishMock: jest.Mock<void, [scientist.Results<[], string>]> =
        jest.fn<void, [scientist.Results<[], string>]>();

      afterEach(() => {
        publishMock.mockClear();
      });

      async function ctrl(): Promise<string> {
        throw new Error('Kaos!');
      }

      async function candi(): Promise<string> {
        await sleep(125);
        return 'Kane';
      }

      it('should reject', () => {
        const experiment = scientist.experimentAsync({
          name: 'async cthrow1',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        return expect(experiment()).rejects.toMatchObject({ message: 'Kaos!' });
      });

      it('should publish results', async () => {
        const experiment = scientist.experimentAsync({
          name: 'async cthrow2',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        try {
          await experiment();
        } catch {
          // swallow error
        }

        expect(publishMock.mock.calls.length).toBe(1);
        const results = publishMock.mock.calls[0][0];
        expect(results.experimentName).toBe('async cthrow2');
        expect(results.experimentArguments).toEqual([]);
        expect(results.controlResult).toBeUndefined();
        expect(results.candidateResult).toBe('Kane');
        expect(results.controlError).toBeDefined();
        expect(results.controlError.message).toBe('Kaos!');
        expect(results.candidateError).toBeUndefined();
        expect(results.controlTimeMs).toBeUndefined();
        expect(results.candidateTimeMs).toBeDefined();
        expect(results.candidateTimeMs).toBeGreaterThan(0);
      });
    });

    describe('when both reject', () => {
      const publishMock: jest.Mock<void, [scientist.Results<[], string>]> =
        jest.fn<void, [scientist.Results<[], string>]>();

      afterEach(() => {
        publishMock.mockClear();
      });

      async function ctrl(): Promise<string> {
        throw new Error('Kaos!');
      }

      async function candi(): Promise<string> {
        return Promise.reject(new Error("Candy I can't let you go"));
      }

      it('should reject with control error', () => {
        const experiment = scientist.experimentAsync({
          name: 'async bothrow1',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        return expect(experiment()).rejects.toMatchObject({ message: 'Kaos!' });
      });

      it('should publish results', async () => {
        const experiment = scientist.experimentAsync({
          name: 'async bothrow2',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        try {
          await experiment();
        } catch {
          // swallow error
        }

        expect(publishMock.mock.calls.length).toBe(1);
        const results = publishMock.mock.calls[0][0];
        expect(results.experimentName).toBe('async bothrow2');
        expect(results.experimentArguments).toEqual([]);
        expect(results.controlResult).toBeUndefined();
        expect(results.candidateResult).toBeUndefined();
        expect(results.controlError).toBeDefined();
        expect(results.controlError.message).toBe('Kaos!');
        expect(results.candidateError).toBeDefined();
        expect(results.candidateError.message).toBe("Candy I can't let you go");
        expect(results.controlTimeMs).toBeUndefined();
        expect(results.candidateTimeMs).toBeUndefined();
      });
    });

    describe.each(falsyValues)(
      'when control rejects with $label',
      ({ value }) => {
        const publishMock: jest.Mock<void, [scientist.Results<[], string>]> =
          jest.fn<void, [scientist.Results<[], string>]>();

        afterEach(() => {
          publishMock.mockClear();
        });

        const experiment = scientist.experimentAsync({
          name: 'async falsy reject',
          control: (): Promise<string> => Promise.reject(value),
          candidate: async (): Promise<string> => 'Kane',
          options: {
            publish: publishMock,
            inParallel
          }
        });

        it('should reject with the same value', () => {
          return expect(experiment()).rejects.toBe(value);
        });

        it('should publish the control error', async () => {
          await experiment().catch(() => undefined);

          expect(publishMock.mock.calls.length).toBe(1);
          const results = publishMock.mock.calls[0][0];
          expect(results).toHaveProperty('controlError', value);
          expect(results.controlFailed).toBe(true);
          expect(results.candidateFailed).toBe(false);
        });
      }
    );

    describe.each(falsyValues)(
      'when candidate rejects with $label',
      ({ value }) => {
        it('should publish the candidate error', async () => {
          const publishMock = jest.fn<void, [scientist.Results<[], string>]>();
          const experiment = scientist.experimentAsync({
            name: 'async falsy candidate reject',
            control: async (): Promise<string> => 'Ctrl',
            candidate: (): Promise<string> => Promise.reject(value),
            options: {
              publish: publishMock,
              inParallel
            }
          });

          await expect(experiment()).resolves.toBe('Ctrl');

          expect(publishMock.mock.calls.length).toBe(1);
          const results = publishMock.mock.calls[0][0];
          expect(results).toHaveProperty('candidateError', value);
          expect(results.candidateFailed).toBe(true);
          expect(results.controlFailed).toBe(false);
        });
      }
    );

    describe('when neither function rejects', () => {
      it('should report no failures and keep error properties', async () => {
        const publishMock = jest.fn<void, [scientist.Results<[], string>]>();
        const experiment = scientist.experimentAsync({
          name: 'async no errors',
          control: async (): Promise<string> => 'Ctrl',
          candidate: async (): Promise<string> => 'Candi',
          options: {
            publish: publishMock,
            inParallel
          }
        });

        await experiment();

        const results = publishMock.mock.calls[0][0];
        expect(results.controlFailed).toBe(false);
        expect(results.candidateFailed).toBe(false);
        expect(Object.keys(results)).toEqual(
          expect.arrayContaining(['controlError', 'candidateError'])
        );
      });
    });

    describe('when enabled option is specified', () => {
      const publishMock: jest.Mock<
        void,
        [scientist.Results<[string], string>]
      > = jest.fn<void, [scientist.Results<[string], string>]>();

      const candidateMock: jest.Mock<Promise<string>, [string]> = jest.fn<
        Promise<string>,
        [string]
      >();

      afterEach(() => {
        publishMock.mockClear();
        candidateMock.mockClear();
      });

      describe('when enabled returns false', () => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        function enabled(_: string): boolean {
          return false;
        }

        describe('when control resolves', () => {
          async function ctrl(s: string): Promise<string> {
            await sleep(125);
            return `Ctrl+${s}`;
          }

          it('should not run candidate', async () => {
            const experiment = scientist.experimentAsync({
              name: 'async disabled1',
              control: ctrl,
              candidate: candidateMock,
              options: {
                publish: publishMock,
                enabled,
                inParallel
              }
            });

            await experiment('C');

            expect(candidateMock.mock.calls.length).toBe(0);
          });

          it('should await result of control', async () => {
            const experiment = scientist.experimentAsync({
              name: 'async disabled2',
              control: ctrl,
              candidate: candidateMock,
              options: {
                publish: publishMock,
                enabled,
                inParallel
              }
            });

            const result: string = await experiment('C');

            expect(result).toBe('Ctrl+C');
          });

          it('should not publish results', async () => {
            const experiment = scientist.experimentAsync({
              name: 'async disabled3',
              control: ctrl,
              candidate: candidateMock,
              options: {
                publish: publishMock,
                enabled,
                inParallel
              }
            });

            await experiment('C');

            expect(publishMock.mock.calls.length).toBe(0);
          });
        });

        describe('when control rejects', () => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          async function ctrl(_: string): Promise<string> {
            throw new Error('Kaos!');
          }

          it('should reject', () => {
            const experiment = scientist.experimentAsync({
              name: 'async cthrow1',
              control: ctrl,
              candidate: candidateMock,
              options: {
                publish: publishMock,
                enabled,
                inParallel
              }
            });

            return expect(experiment('C')).rejects.toMatchObject({
              message: 'Kaos!'
            });
          });

          it('should not run candidate', async () => {
            const experiment = scientist.experimentAsync({
              name: 'async disabledthrow2',
              control: ctrl,
              candidate: candidateMock,
              options: {
                publish: publishMock,
                enabled,
                inParallel
              }
            });

            try {
              await experiment('C');
            } catch {
              // swallow error
            }

            expect(candidateMock.mock.calls.length).toBe(0);
          });

          it('should not publish results', async () => {
            const experiment = scientist.experimentAsync({
              name: 'async disabledthrow3',
              control: ctrl,
              candidate: candidateMock,
              options: {
                publish: publishMock,
                enabled,
                inParallel
              }
            });

            try {
              await experiment('C');
            } catch {
              // swallow error
            }

            expect(publishMock.mock.calls.length).toBe(0);
          });
        });

        describe.each(falsyValues)(
          'when control rejects with $label',
          ({ value }) => {
            it('should reject with the same value', () => {
              const experiment = scientist.experimentAsync({
                name: 'async disabled falsy reject',
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                control: (_: string): Promise<string> => Promise.reject(value),
                candidate: candidateMock,
                options: {
                  publish: publishMock,
                  enabled,
                  inParallel
                }
              });

              return expect(experiment('C')).rejects.toBe(value);
            });
          }
        );
      });
    });
  });

  describe('when inParallel is false', () => {
    it('should run candidate to completion before starting control', async () => {
      const events: string[] = [];
      const experiment = scientist.experimentAsync({
        name: 'async sequential order',
        control: logEvents(events, 'control', 'Control'),
        candidate: logEvents(events, 'candidate', 'Candidate'),
        options: { publish: () => {}, inParallel: false }
      });

      await experiment();

      expect(events).toEqual([
        'candidate start',
        'candidate end',
        'control start',
        'control end'
      ]);
    });
  });

  describe.each([{ inParallel: undefined }, { inParallel: true }])(
    'when inParallel is $inParallel',
    ({ inParallel }) => {
      it('should start both functions before either ends', async () => {
        const events: string[] = [];
        const experiment = scientist.experimentAsync({
          name: 'async parallel order',
          control: logEvents(events, 'control', 'Control'),
          candidate: logEvents(events, 'candidate', 'Candidate'),
          options: { publish: () => {}, inParallel }
        });

        await experiment();

        expect(events).toHaveLength(4);
        expect(events.slice(0, 2)).toEqual(
          expect.arrayContaining(['candidate start', 'control start'])
        );
      });
    }
  );

  describe.each([
    { inParallel: undefined, msPerFunction: 1000 },
    { inParallel: true, msPerFunction: 1000 },
    { inParallel: false, msPerFunction: 1000 }
  ])(
    'when functions are slow and inParallel is $inParallel',
    ({ inParallel, msPerFunction }) => {
      const publishMock: jest.Mock<void, [scientist.Results<[], string>]> =
        jest.fn<void, [scientist.Results<[], string>]>();

      afterEach(() => {
        publishMock.mockClear();
      });

      async function ctrl(): Promise<string> {
        await sleep(msPerFunction);
        return 'Control';
      }

      async function candi(): Promise<string> {
        await sleep(msPerFunction);
        return 'Candidate';
      }

      it('should publish individual timings', async () => {
        const allowedVarianceMs = 125;
        const minMs = msPerFunction - allowedVarianceMs;
        const maxMs = msPerFunction + allowedVarianceMs;
        const experiment = scientist.experimentAsync({
          name: 'async parallel2',
          control: ctrl,
          candidate: candi,
          options: {
            publish: publishMock,
            inParallel
          }
        });

        await experiment();

        expect(publishMock.mock.calls.length).toBe(1);
        const results = publishMock.mock.calls[0][0];
        expect(results.controlTimeMs).toBeDefined();
        expect(results.controlTimeMs).toBeGreaterThan(minMs);
        expect(results.controlTimeMs).toBeLessThan(maxMs);
        expect(results.candidateTimeMs).toBeDefined();
        expect(results.candidateTimeMs).toBeGreaterThan(minMs);
        expect(results.candidateTimeMs).toBeLessThan(maxMs);
      });
    }
  );

  describe('when default options are used', () => {
    async function ctrl(): Promise<number> {
      return 1;
    }

    async function candi(): Promise<number> {
      return 2;
    }

    let consoleSpy: jest.SpyInstance;

    beforeEach(() => {
      consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    describe('when no options are specified', () => {
      it('should use sensible defaults', async () => {
        const experiment = scientist.experimentAsync({
          name: 'asyncNo1',
          control: ctrl,
          candidate: candi
        });

        await experiment();

        expect(consoleSpy.mock.calls.length).toBe(1);
        expect(consoleSpy.mock.calls[0][0]).toBe(
          'Experiment asyncNo1: difference found'
        );
      });
    });

    describe('when only inParallel option is specified', () => {
      it('should use default publish', async () => {
        const experiment = scientist.experimentAsync({
          name: 'asyncOpt1',
          control: ctrl,
          candidate: candi,
          options: {
            inParallel: false
          }
        });

        await experiment();

        expect(consoleSpy.mock.calls.length).toBe(1);
        expect(consoleSpy.mock.calls[0][0]).toBe(
          'Experiment asyncOpt1: difference found'
        );
      });
    });

    describe.each(falsyValues)(
      'when control rejects with $label and candidate resolves undefined',
      ({ value }) => {
        it('should warn about difference due to control error', async () => {
          const experiment = scientist.experimentAsync({
            name: 'asyncFalsyControlError',
            control: (): Promise<undefined> => Promise.reject(value),
            candidate: async (): Promise<undefined> => undefined
          });

          await experiment().catch(() => undefined);

          expect(consoleSpy.mock.calls.length).toBe(1);
          expect(consoleSpy.mock.calls[0][0]).toBe(
            'Experiment asyncFalsyControlError: difference found'
          );
        });
      }
    );

    describe.each(falsyValues)(
      'when candidate rejects with $label and control resolves undefined',
      ({ value }) => {
        it('should warn about difference due to candidate error', async () => {
          const experiment = scientist.experimentAsync({
            name: 'asyncFalsyCandidateError',
            control: async (): Promise<undefined> => undefined,
            candidate: (): Promise<undefined> => Promise.reject(value)
          });

          await experiment();

          expect(consoleSpy.mock.calls.length).toBe(1);
          expect(consoleSpy.mock.calls[0][0]).toBe(
            'Experiment asyncFalsyCandidateError: difference found'
          );
        });
      }
    );

    describe('when both functions resolve equal values', () => {
      it('should not warn', async () => {
        const experiment = scientist.experimentAsync({
          name: 'asyncDefaultEqual',
          control: async (): Promise<number> => 1,
          candidate: async (): Promise<number> => 1
        });

        await experiment();

        expect(consoleSpy).not.toHaveBeenCalled();
      });
    });

    describe('when both functions reject', () => {
      it('should not warn', async () => {
        const experiment = scientist.experimentAsync({
          name: 'asyncDefaultBothReject',
          control: (): Promise<number> =>
            Promise.reject(new Error('Control error')),
          candidate: (): Promise<number> =>
            Promise.reject(new Error('Candidate error'))
        });

        await expect(experiment()).rejects.toThrow('Control error');

        expect(consoleSpy).not.toHaveBeenCalled();
      });
    });
  });

  describe('when enabled option returns true', () => {
    const publishMock: jest.Mock<void, [scientist.Results<[string], string>]> =
      jest.fn<void, [scientist.Results<[string], string>]>();

    const candidateMock: jest.Mock<Promise<string>, [string]> = jest.fn<
      Promise<string>,
      [string]
    >();

    afterEach(() => {
      publishMock.mockClear();
      candidateMock.mockClear();
    });

    async function ctrl(s: string): Promise<string> {
      return `Ctrl+${s}`;
    }

    function enabled(): boolean {
      return true;
    }

    it('should run candidate', async () => {
      candidateMock.mockResolvedValue('mocked');

      const experiment = scientist.experimentAsync({
        name: 'async enabled1',
        control: ctrl,
        candidate: candidateMock,
        options: {
          publish: publishMock,
          enabled
        }
      });

      await experiment('C');

      expect(candidateMock.mock.calls.length).toBe(1);
    });

    it('should publish results', async () => {
      candidateMock.mockResolvedValue('mocked');

      const experiment = scientist.experimentAsync({
        name: 'async enabled2',
        control: ctrl,
        candidate: candidateMock,
        options: {
          publish: publishMock,
          enabled
        }
      });

      await experiment('C');

      expect(publishMock.mock.calls.length).toBe(1);
    });
  });

  describe('when there are multiple arguments', () => {
    it('should pass them unchanged to every function', async () => {
      const obj = { key: 'value' };
      const publishMock = jest.fn<
        void,
        [scientist.Results<[string, number, object], string>]
      >();
      const control = jest.fn(
        async (s: string, i: number, o: object) => s + i + o
      );
      const candidate = jest.fn(
        async (s: string, i: number, o: object) => s + i + o
      );
      const enabled = jest.fn(
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        (_s: string, _i: number, _o: object): boolean => true
      );
      const experiment = scientist.experimentAsync({
        name: 'async args',
        control,
        candidate,
        options: { publish: publishMock, enabled }
      });

      await experiment('a', 1, obj);

      const expectedArgs = ['a', 1, obj];
      expect(control).toHaveBeenCalledWith(...expectedArgs);
      expect(candidate).toHaveBeenCalledWith(...expectedArgs);
      expect(enabled).toHaveBeenCalledWith(...expectedArgs);
      const results = publishMock.mock.calls[0][0];
      expect(results.experimentArguments).toEqual(expectedArgs);
      expect(results.experimentArguments[2]).toBe(obj);
    });
  });

  describe('when publish throws', () => {
    const publishError = new Error('Publish error');
    const throwingPublish = (): void => {
      throw publishError;
    };

    it('should reject with the publish error instead of resolving', () => {
      const experiment = scientist.experimentAsync({
        name: 'async publish throws',
        control: async (): Promise<string> => 'Ctrl',
        candidate: async (): Promise<string> => 'Candi',
        options: { publish: throwingPublish }
      });

      return expect(experiment()).rejects.toBe(publishError);
    });

    it('should reject with the publish error instead of the control error', () => {
      const experiment = scientist.experimentAsync({
        name: 'async publish throws control rejects',
        control: (): Promise<string> => Promise.reject(new Error('Kaos!')),
        candidate: async (): Promise<string> => 'Candi',
        options: { publish: throwingPublish }
      });

      return expect(experiment()).rejects.toBe(publishError);
    });
  });

  describe('when enabled throws', () => {
    it('should reject without running either function', async () => {
      const publishMock = jest.fn<void, [scientist.Results<[], string>]>();
      const control = jest.fn(async (): Promise<string> => 'Ctrl');
      const candidate = jest.fn(async (): Promise<string> => 'Candi');
      const experiment = scientist.experimentAsync({
        name: 'async enabled throws',
        control,
        candidate,
        options: {
          publish: publishMock,
          enabled: (): boolean => {
            throw new Error('Enabled error');
          }
        }
      });

      await expect(experiment()).rejects.toThrow('Enabled error');

      expect(control).not.toHaveBeenCalled();
      expect(candidate).not.toHaveBeenCalled();
      expect(publishMock).not.toHaveBeenCalled();
    });
  });

  describe('when a function throws synchronously instead of rejecting', () => {
    const syncError = new Error('Sync throw');
    const throwsSync = (): Promise<string> => {
      throw syncError;
    };

    it('should treat a synchronous candidate throw as a failure', async () => {
      const publishMock = jest.fn<void, [scientist.Results<[], string>]>();
      const experiment = scientist.experimentAsync({
        name: 'async candidate sync throw',
        control: async (): Promise<string> => 'Ctrl',
        candidate: throwsSync,
        options: { publish: publishMock }
      });

      await expect(experiment()).resolves.toBe('Ctrl');

      const results = publishMock.mock.calls[0][0];
      expect(results.candidateFailed).toBe(true);
      expect(results.candidateError).toBe(syncError);
    });

    it('should treat a synchronous control throw as a failure', async () => {
      const publishMock = jest.fn<void, [scientist.Results<[], string>]>();
      const experiment = scientist.experimentAsync({
        name: 'async control sync throw',
        control: throwsSync,
        candidate: async (): Promise<string> => 'Candi',
        options: { publish: publishMock }
      });

      await expect(experiment()).rejects.toBe(syncError);

      const results = publishMock.mock.calls[0][0];
      expect(results.controlFailed).toBe(true);
      expect(results.controlError).toBe(syncError);
    });

    it('should reject with a synchronous control throw when disabled', async () => {
      const publishMock = jest.fn<void, [scientist.Results<[], string>]>();
      const experiment = scientist.experimentAsync({
        name: 'async disabled control sync throw',
        control: throwsSync,
        candidate: async (): Promise<string> => 'Candi',
        options: { publish: publishMock, enabled: (): boolean => false }
      });

      await expect(experiment()).rejects.toBe(syncError);

      expect(publishMock).not.toHaveBeenCalled();
    });
  });
});
