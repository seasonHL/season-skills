import test from 'node:test';
import assert from 'node:assert/strict';
import { plan } from './timeline.js';

test('movement uses a unit axis, staggers parts and delays labels', () => {
  const shot = plan({axis:[0,3,4], offsets:[5,-5], fps:30, gap:3, move:24});
  assert.equal(shot.settled,27);
  const early = shot.at(2/30);
  assert.ok(early[0].progress > 0);
  assert.equal(early[1].progress,0);
  const before = shot.at(.3);
  const arrived = shot.at(27/30);
  assert.deepEqual(arrived[0].delta,[0,3,4]);
  assert.deepEqual(arrived[1].delta.slice(1),[-3,-4]);
  assert.ok(arrived.every(part => part.label === 0));
  assert.ok(shot.at(2).every(part => part.label === 1));
  assert.deepEqual(shot.at(.3),before);
  assert.throws(() => shot.at(NaN));
  assert.throws(() => plan({axis:[0,0,0],offsets:[1]}));
});
