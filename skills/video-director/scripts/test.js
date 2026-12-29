import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { storyboard, prepareShots, runShots, catalog } from '../shots.js';
import { selectSkills, invokeShots } from '../select.js';

const board = JSON.parse(fs.readFileSync(new URL('../assets/board.json', import.meta.url)));
const tools = ['browser-demo-video', 'ui-motion-craft', 'auto-talk-edit', 'vertical-video-recut']
  .map(key => ({key}));

test('review a storyboard even without installed skills', async () => {
  const result = storyboard(board);
  assert.equal(result.mode, 'design');
  assert.equal(result.shots.length, 2);
  assert.equal(result.shots[1].focus, board.shots[1].focus);
  assert.equal(result.shots[1].review.length, 4);
  assert.deepEqual(result.steps, []);
  let called = false;
  await invokeShots(storyboard(board, tools), () => { called = true; });
  assert.equal(called, false);
  assert.throws(() => storyboard([board.shots[0], board.shots[0]]));
});

test('only select available tools within the current scope', () => {
  const keys = brief => selectSkills({brief}, tools).steps.map(s => s.key);
  assert.deepEqual(keys('网页演示'), ['ui-motion-craft', 'browser-demo-video']);
  assert.deepEqual(keys('仅录屏'), ['browser-demo-video']);
  assert.deepEqual(keys('竖屏重剪口播实录'), ['auto-talk-edit','vertical-video-recut']);
  assert.deepEqual(keys('只改字幕，其他不变'), []);
  assert.equal(storyboard({...board, context:{preview:true}}, tools).mode, 'off');
  assert.deepEqual(storyboard([{id:'a', start:0, end:2, action:'静止', narration:'网页演示'}], tools).shots[0].steps, []);
});

test('host resolves relative entries and records a single result per call', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'director-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const key = 'ui-motion-craft';
  const file = path.join(key, 'SKILL.md');
  fs.mkdirSync(path.join(dir, key));
  fs.writeFileSync(path.join(dir, file), 'Example');
  assert.deepEqual(catalog(dir), [{key}]);
  const routing = {project:{brief:'按钮交互'}, skills:[{key,file}]};
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify({stage:0, routing}));
  const output = prepareShots(dir, [board.shots[1]]);
  const result = await runShots(output, (shot, step, text) => ({status:'applied', detail:text}));
  assert.deepEqual(result, [{id:'s02', key, status:'applied', detail:'Example'}]);
  await assert.rejects(runShots(output, () => {}), {code:'EEXIST'});
});
