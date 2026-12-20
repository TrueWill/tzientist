'use strict';

const assert = require('node:assert/strict');
const { experiment, experimentAsync } = require('tzientist');

function runSync(control, candidate, options = {}) {
  const published = [];
  const run = experiment({
    name: 'smoke',
    control,
    candidate,
    options: { publish: (results) => published.push(results), ...options }
  });
  return { run, published };
}

function checkSyncEqual() {
  const { run, published } = runSync(
    (a, b) => a + b,
    (a, b) => b + a
  );
  assert.equal(run(1, 2), 3);
  assert.equal(published.length, 1);
  assert.equal(published[0].controlResult, 3);
  assert.equal(published[0].candidateResult, 3);
  assert.equal(published[0].controlFailed, false);
  assert.equal(published[0].candidateFailed, false);
}

function checkSyncDifferent() {
  const { run, published } = runSync(
    (s) => `Ctrl+${s}`,
    (s) => s
  );
  assert.equal(run('C'), 'Ctrl+C');
  assert.equal(published[0].controlResult, 'Ctrl+C');
  assert.equal(published[0].candidateResult, 'C');
}

function checkSyncCandidateThrows() {
  const error = new Error('candidate');
  const { run, published } = runSync(
    () => 'Ctrl',
    () => {
      throw error;
    }
  );
  assert.equal(run(), 'Ctrl');
  assert.equal(published[0].candidateFailed, true);
  assert.equal(published[0].candidateError, error);
  assert.equal(published[0].controlFailed, false);
}

function checkSyncControlThrows() {
  const error = new Error('control');
  const { run, published } = runSync(
    () => {
      throw error;
    },
    () => 'Candi'
  );
  assert.throws(() => run(), error);
  assert.equal(published[0].controlFailed, true);
  assert.equal(published[0].controlError, error);
  assert.equal(published[0].candidateResult, 'Candi');
}

function checkSyncArgumentsAndEnabled() {
  const enabledCalls = [];
  const enabled = (...args) => {
    enabledCalls.push(args);
    return true;
  };
  const { run, published } = runSync(
    (s, i) => s.repeat(i),
    (s, i) => s.repeat(i),
    { enabled }
  );
  assert.equal(run('ab', 2), 'abab');
  assert.deepEqual(enabledCalls, [['ab', 2]]);
  assert.deepEqual(published[0].experimentArguments, ['ab', 2]);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function logEvents(events, label, result) {
  return async () => {
    events.push(`${label} start`);
    await sleep(10);
    events.push(`${label} end`);
    return result;
  };
}

async function runAsyncOrder(inParallel) {
  const events = [];
  const published = [];
  const run = experimentAsync({
    name: 'smoke async',
    control: logEvents(events, 'control', 'Ctrl'),
    candidate: logEvents(events, 'candidate', 'Candi'),
    options: { publish: (results) => published.push(results), inParallel }
  });
  assert.equal(await run(), 'Ctrl');
  assert.equal(published[0].candidateResult, 'Candi');
  return events;
}

async function checkAsyncSequential() {
  const events = await runAsyncOrder(false);
  assert.deepEqual(events, [
    'candidate start',
    'candidate end',
    'control start',
    'control end'
  ]);
}

async function checkAsyncParallel() {
  const events = await runAsyncOrder(true);
  assert.deepEqual(events.slice(0, 2).sort(), [
    'candidate start',
    'control start'
  ]);
}

async function checkAsyncControlRejects() {
  const error = new Error('control');
  const published = [];
  const run = experimentAsync({
    name: 'smoke async reject',
    control: async () => {
      await sleep(10);
      throw error;
    },
    candidate: async () => 'Candi',
    options: { publish: (results) => published.push(results) }
  });
  await assert.rejects(run(), error);
  assert.equal(published[0].controlFailed, true);
  assert.equal(published[0].controlError, error);
  assert.equal(published[0].candidateResult, 'Candi');
}

async function main() {
  checkSyncEqual();
  checkSyncDifferent();
  checkSyncCandidateThrows();
  checkSyncControlThrows();
  checkSyncArgumentsAndEnabled();
  await checkAsyncSequential();
  await checkAsyncParallel();
  await checkAsyncControlRejects();
  console.log('CommonJS smoke test passed');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
