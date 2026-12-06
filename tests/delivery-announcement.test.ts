import assert from 'node:assert/strict';
import test from 'node:test';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {contentFor} from '../src/life/content';
import {manifestFor} from '../src/life/scheduler/content';
import {createSchedule,windowDecision} from '../src/life/scheduler/engine';
import {createReadingState} from '../src/life/reading-threads/engine';
import {libraryFor} from '../src/life/reading';
import {createSave,parseSave} from '../src/life/saves';
import {weight,pending} from '../src/cognition/engine';
import type {Life,LifeCommand} from '../src/life/types';
import type {ReadingWindow} from '../src/life/reading-threads/types';

const act=(life:Life,c:LifeCommand)=>step(baseStory,life,c);
const id='delivery_announcement';
function arrival(seed:number){
  let life=createLife(baseStory,seed);
  for(let i=0;i<300;i++){
    if(life.mind.instance.nodeId===id && !pending(life.mind))return life;
    const command=nextCommand(life,{visitor:false,war:false,ending:'leave_next_step_blank'});
    if(!command)break;
    life=act(life,command);
  }
}
test('unread delivery encounter offers four distinct replies and resumes a real public window',()=>{
  let first:Life|undefined;
  for(let seed=1;seed<=80 && !first;seed++)first=arrival(seed);
  assert(first);assert(!first.commands.some(c=>c.type==='read'));
  const node=contentFor(first.contentVersion).nodes.find(n=>n.id===id)!;
  assert.equal(node.choices.length,4);
  const {state,mind,schedule}=first;
  for(const choice of node.choices){
    const after=act(first,{type:'cognition',command:{type:'choose',choiceId:choice.id,investment:0}});
    const leave=choice.id==='delivery_leave';
    assert.deepEqual(after.state.resources,state.resources);
    assert.deepEqual(after.mind.instance.hidden,mind.instance.hidden);
    assert.equal(after.mind.rngState,mind.rngState);assert.equal(after.schedule!.rng,schedule!.rng);
    assert.equal(weight(after.mind)-weight(mind),leave?0:1);
    assert.deepEqual(after.mind.world.flags,mind.world.flags);
    assert.deepEqual(after.schedule!.commitments,schedule!.commitments);
    assert.deepEqual(parseSave(JSON.stringify(createSave(after)),baseStory).life,after);
    const done=act(after,{type:'cognition',command:{type:'continue'}});
    assert(!done.schedule!.active);assert.notEqual(done.mind.instance.nodeId,id);
    assert.equal(done.schedule!.seen.filter(x=>x===id).length,1);
  }
  const full=structuredClone(first);full.mind.instance.context.capacity=weight(full.mind);
  assert.throws(()=>act(full,{type:'cognition',command:{type:'choose',choiceId:'delivery_direction',investment:0}}));
  assert(act(full,{type:'cognition',command:{type:'choose',choiceId:'delivery_leave',investment:0}}));
});
test('delivery pool respects protection, space, one-time eligibility and earlier promises',()=>{
  const m=structuredClone(manifestFor('0.18.0'));m.encounters=m.encounters.filter(e=>e.id===id);
  assert.equal(m.encounters.length,1);
  const s=createSchedule(13),rng=s.rng;
  const w:ReadingWindow={load:100,capacity:100,weights:{},threads:[],state:createReadingState('production')};
  const win={phase:'settled',channel:'public',hours:0,chance:1};
  assert.equal(windowDecision(s,m,'protected',{...win,protected:true},{},true,w),null);
  assert.equal(windowDecision(s,m,'full',win,{},true,w),null);assert.equal(s.rng,rng);
  w.load=99;
  s.commitments.push({id:'earlier',role:'branch',title:'earlier',afterHours:0,afterScenes:0,mode:'choice',eventId:'report_reader',fallbackEventId:'report_reader',channels:['public'],sequence:0,createdHour:0,dueHour:0,dueScene:0,deferredHours:0,status:'pending'});
  assert.equal(windowDecision(s,m,'due',win,{},true,w)?.id,'earlier');
  assert.equal(windowDecision(s,m,'free',win,{},true,w)?.id,id);
  assert.equal(windowDecision(s,m,'again',win,{},true,w),null);
});
test('both complete public threads retain separate sources; reading makes no suggestion',()=>{
  const library=libraryFor('0.18.0');
  for(const [entryId,source] of [['cleaning_kpi','AIANE2-F11'],['delivery_right_of_way','AIANE2-F12']]){
    const entry=library.entries.find(e=>e.id===entryId)!;
    assert.equal(entry.sourceRecord,source);assert.equal(entry.section,'daily');
    assert(entry.posts.length>=20);
    assert(!libraryFor('0.17.0').entries.some(e=>e.id===entryId));
    let l=createLife(baseStory,3);while(l.mind.instance.nodeId!=='days_tickets')l=act(l,nextCommand(l)!);
    const read=act(l,{type:'read',entryId});assert.equal(weight(read.mind)-weight(l.mind),entry.weight);
    assert.deepEqual(read.mind.world.flags,l.mind.world.flags);
    assert.deepEqual(read.schedule!.commitments,l.schedule!.commitments);
    assert.equal(read.schedule!.rng,l.schedule!.rng);
  }
});
