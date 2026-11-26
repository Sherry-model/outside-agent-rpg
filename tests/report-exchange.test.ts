import test from 'node:test';
import assert from 'node:assert/strict';
import {baseStory,nextCommand,nodeId} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {reportAvailable,canWait} from '../src/life/scheduler/integration';
import {due} from '../src/life/scheduler/engine';
import {pending} from '../src/cognition/engine';
import {createSave,parseSave} from '../src/life/saves';
import {contentFor} from '../src/life/content';
import {libraryFor} from '../src/life/reading';
import {hasTranslation} from '../src/i18n';
import {memoryCues} from '../src/cognition/guidance';
import type {Life,LifeCommand} from '../src/life/types';
import type {Memory} from '../src/cognition/types';

function reach(life:Life, stop:(life:Life)=>boolean) {
  for (let i=0;i<400;i++) {
    if (stop(life)) return life;
    let command:LifeCommand|null;
    if (canWait(life) && life.schedule!.commitments.some(p=>p.status==='pending' && p.id.startsWith('report_'))) {
      const ready=due(life.schedule!).find(p=>p.mode!=='summary');
      command=ready?{type:'respond',promiseId:ready.id}:{type:'wait',hours:24,missed:[]};
    } else {
      command=nextCommand(life,{visitor:false,war:false,overrides:{chance_application:'application_leave'}});
    }
    assert(command);life=step(baseStory,life,command);
  }
  throw Error('Expected report window did not arrive');
}
const choose=(life:Life,choiceId:string)=>step(baseStory,life,{type:'cognition',command:{type:'choose',choiceId,investment:0}});
const advance=(life:Life)=>step(baseStory,life,{type:'cognition',command:{type:'continue'}});
const arrival=(id:string)=>(life:Life)=>nodeId(life)===id && !pending(life.mind);

test('report correspondence resumes the original scene, protects a weekly reply and needs consent for lunch',()=>{
  const before=reach(createLife(baseStory,43),reportAvailable);
  const first=step(baseStory,before,{type:'open-report'});
  assert.throws(()=>step(baseStory,first,{type:'open-report'}));
  for(const exit of ['report_end','report_local']) {
    const closed=advance(choose(first,exit));
    assert.equal(nodeId(closed),nodeId(before));assert(!reportAvailable(closed));
    assert(!closed.schedule!.commitments.some(p=>p.id.startsWith('report_')));
  }
  const paid=choose(first,'report_ask');
  assert.equal(paid.state.resources.Compute,before.state.resources.Compute-1);
  const queued=advance(paid);
  assert.throws(()=>step(baseStory,queued,{type:'respond',promiseId:'report_reader'}));
  const reader=reach(queued,arrival('report_reader'));
  assert(reader.schedule!.hour>=queued.schedule!.hour+24);
  const closed=advance(choose(reader,'report_close'));
  assert(!closed.schedule!.commitments.some(p=>p.id.startsWith('report_') && p.status==='pending'));
  const next=advance(choose(reader,'report_postcard'));
  const promise=next.schedule!.commitments.find(p=>p.id==='report_postcard_letter')!;
  assert.equal(promise.dueHour,promise.createdHour+168);assert.equal(promise.deadlineHour,undefined);
  assert.deepEqual(parseSave(JSON.stringify(createSave(next)),baseStory).life,next);
  const letter=reach(next,arrival('report_postcard_letter'));
  assert.equal(letter.interlude,'complete');assert(letter.mind.world.flags.report_contact_met);
  assert(!choose(letter,'report_postcard_file').schedule!.commitments.some(p=>p.id==='report_lunch'));
  const lunch=reach(advance(choose(letter,'report_postcard_photo')),arrival('report_lunch'));
  assert(lunch.schedule!.hour>=letter.schedule!.hour+24);
  const done=advance(choose(lunch,'lunch_quiet'));assert(!done.schedule!.active);
  assert.deepEqual(parseSave(JSON.stringify(createSave(done)),baseStory).life,done);
});

test('report text, retained clauses and cues are available in both languages and belong only to 0.18',()=>{
  const content=contentFor('0.18.0'), old=contentFor('0.17.0');
  const nodes=content.nodes.filter(n=>n.id.startsWith('report_'));assert.equal(nodes.length,6);
  assert(!old.nodes.some(n=>n.id==='report_draft'));assert(!libraryFor('0.17.0').entries.some(e=>e.id==='report_exit_terms'));
  for(const node of nodes){
    const strings=[node.title,...node.text,...node.choices.flatMap(c=>[c.text,c.hint,...c.outcome!.text])];
    for(const text of strings)assert(hasTranslation(text),text);
  }
  for(const [id,meaning] of Object.entries(content.semantic!.sources).filter(([id])=>id.startsWith('report_')||id.startsWith('lunch_')||id.startsWith('reading:report_'))){
    for(const c of meaning.clauses){assert(hasTranslation(c.gist),id);assert(hasTranslation(c.abstract),id)}
    assert(memoryCues({body:meaning} as Memory).length,id);
  }
});

test('idle_keep suppresses the adjacent idle draw without replacing it',()=>{
  const end=reach(createLife(baseStory,29),l=>l.schedule!.decisions.some(d=>d.reason==='adjacent-idle'));
  const window=end.schedule!.decisions.at(-1)!;assert.equal(window.selected,null);assert(window.window.endsWith(':days_idle'));
  assert(!end.schedule!.seen.includes('chance_idle'));assert(!end.schedule!.active);
});
