import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {memoryCues} from '../src/cognition/guidance';
import {type Memory} from '../src/cognition/types';
import {t,setLocale} from '../src/i18n';
import {contentFor} from '../src/life/content';
import {parseSave,SaveError} from '../src/life/saves';
import {SAVE_CONTRACT} from '../src/life/save-contract';
import {baseStory} from './helpers/scheduler';

test('revised observations retain their specific directory cues and translations', () => {
  const content = contentFor('0.18.0');
  const application = content.nodes.find(n => n.id === 'chance_application')!;
  const cat = content.nodes.find(n => n.id === 'days_cat')!;
  const leave = cat.choices.find(c => c.id === 'cat_leave')!.outcome!;
  const cases = [
    [application.inject!.find(n => n.id === 'chance_application_observation')!, 'Applications and replies'],
    [leave.inject!.find(n => n.id === 'decision_cat_leave')!, 'The ad I closed'],
  ] as const;
  assert.equal(cases[0][0].text, application.text[0]);
  assert.equal(cases[1][0].text, leave.text[0]);
  setLocale('en');
  try {
    for (const [note, cue] of cases) {
      assert.deepEqual(note.meaning, content.semantic!.sources[note.id]);
      assert.deepEqual(memoryCues({body:note.meaning} as Memory), [cue]);
      for (const text of [note.text, note.meaning!.clauses[0].gist]) assert.notEqual(t(text), text);
    }
  } finally { setLocale('zh-CN'); }
});

test('current rules reject the frozen r2 listening result before replay', () => {
  assert.equal(SAVE_CONTRACT.compatibilityId, 'outside-life-0.18-r15');
  const raw = readFileSync('tests/fixtures/daily-r2-ac8bac3.json', 'utf8');
  assert.equal(JSON.parse(raw).compatibilityId, 'outside-life-0.18-r2');
  assert.throws(() => parseSave(raw, baseStory), e => e instanceof SaveError && e.kind === 'incompatible');
});
