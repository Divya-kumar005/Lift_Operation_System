import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateArrivalSeconds, getCapacity } from './liftMetrics.js';

const assertSeconds = (actual, expected) => assert.equal(Math.round(actual * 10) / 10, expected);

test('capacity honors both passenger and weight limits', () => {
  assert.deepEqual(getCapacity(1, 75), {
    availableSpaces: 7,
    remainingWeightKg: 525,
    isLimited: false,
  });
  assert.equal(getCapacity(7, 525).availableSpaces, 1);
  assert.equal(getCapacity(8, 600).availableSpaces, 0);
  assert.equal(getCapacity(0, 550).availableSpaces, 0);
});

test('ETA includes travel and opening time at the requested floor', () => {
  assertSeconds(estimateArrivalSeconds({
    floor: 0,
    direction: 'idle',
    door: 'closed',
    doorSeconds: 5,
    requests: [],
    target: 2,
  }), 2.8);
});

test('ETA accounts for an intermediate stop, current direction, and open-door dwell', () => {
  assertSeconds(estimateArrivalSeconds({
    floor: 5,
    direction: 'up',
    door: 'closed',
    doorSeconds: 5,
    requests: [7],
    target: 0,
  }), 16.1);
  assertSeconds(estimateArrivalSeconds({
    floor: 0,
    direction: 'idle',
    door: 'open',
    doorSeconds: 2,
    requests: [],
    target: 2,
  }), 5.8);
});
