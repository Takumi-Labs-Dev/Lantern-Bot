'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { evaluate } = require('../src/monitor');

const box = (extra = {}) => ({ id: 'a', name: 'bot', status: 'running', health: null, exitCode: 0, restartCount: 0, ...extra });

function run(steps) {
  let services = {};
  return steps.map((containers, i) => {
    const result = evaluate(services, containers, { now: i * 30_000, downAfter: 2, restartLimit: 3 });
    services = result.services;
    return result.events.map((e) => e.type);
  });
}

test('alerts once after two failed checks, then reports recovery', () => {
  const dead = box({ status: 'exited', exitCode: 1 });
  assert.deepStrictEqual(run([[box()], [dead], [dead], [dead], [box()]]), [[], [], ['down'], [], ['recovered']]);
});

test('a single blip stays silent', () => {
  assert.deepStrictEqual(run([[box()], [box({ status: 'exited' })], [box()]]), [[], [], []]);
});

test('containers already stopped at first sight do not ping', () => {
  const dead = box({ status: 'exited' });
  assert.deepStrictEqual(run([[dead], [dead], [dead]]), [[], [], []]);
});

test('a removed container is dropped without a ping', () => {
  assert.deepStrictEqual(run([[box()], [], []]), [[], [], []]);
  const before = evaluate({}, [box()], { now: 0, downAfter: 2, restartLimit: 3 }).services;
  assert.deepStrictEqual(evaluate(before, [], { now: 1, downAfter: 2, restartLimit: 3 }).services, {});
});

test('detects a restart loop and recovers after the window', () => {
  const steps = [[box()], [box({ restartCount: 1 })], [box({ restartCount: 3 })]];
  for (let i = 0; i < 21; i++) steps.push([box({ restartCount: 3 })]);
  const events = run(steps).flat();
  assert.deepStrictEqual(events, ['looping', 'recovered']);
});

test('reports a failing health check', () => {
  assert.deepStrictEqual(run([[box()], [box({ health: 'unhealthy' })]]), [[], ['unhealthy']]);
});
