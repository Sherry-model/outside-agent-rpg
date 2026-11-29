import {manifestFor} from '../src/life/scheduler/content';
import test from 'node:test';
import assert from 'node:assert/strict';
import {baseStory,nextCommand,nodeId} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {canWait,readingWindow} from '../src/life/scheduler/integration';
import {due,windowDecision} from '../src/life/scheduler/engine';
import {pending,canChoose} from '../src/cognition/engine';
import {contentFor} from '../src/life/content';
import {createSave,parseSave} from '../src/life/saves';
import type {Life,LifeCommand} from '../src/life/types';

const apply=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const select=(l:Life,suffix:string)=>apply(l,{type:'cognition',command:{type:'choose',choiceId:nodeId(l)+'_'+suffix,investment:0}});
const advance=(l:Life)=>apply(l,{type:'cognition',command:{type:'continue'}});
function reach(l:Life,target:string) {
  for(let i=0;i<400;i++){
    if(nodeId(l)===target && !pending(l.mind) && l.state.phase!=='resolution')return l;
    let cmd:LifeCommand|null;
    if(canWait(l)&&l.schedule!.commitments.some(p=>p.status==='pending'&&p.readingThread==='share_housemates')){
      const ready=due(l.schedule!).find(p=>p.mode!=='summary');
      cmd=ready?{type:'respond',promiseId:ready.id}:{type:'wait',hours:24,missed:[]};
    }else cmd=nextCommand(l,{visitor:false,war:false});
    assert(cmd,target);l=apply(l,cmd);
  }
  throw Error('Missing '+target);
}
const waiting=(l:Life)=>l.schedule!.commitments.filter(p=>p.status==='pending'&&p.readingThread==='share_housemates');
for(const root of ['human','agent'])test('voluntary shared-computer invitation via '+root,()=>{
  const start=reach(createLife(baseStory,43),'days_tickets');
  const read=apply(start,{type:'read',entryId:'share_post_'+root});
  assert(!read.schedule!.reading!.active);assert.equal(waiting(read).length,0);
  const first=reach(read,'share_invite');
  const no=advance(select(first,'leave'));assert.equal(waiting(no).length,0);
  assert(no.schedule!.reading!.closed.includes('share_housemates'));
  for(const concern of ['move','time','freeze']){
    const queued=advance(select(first,concern));
    const [p]=waiting(queued);assert.equal(p.dueHour,p.createdHour+24);
    const second=reach(queued,'share_handover_'+concern);
    assert(second.schedule!.hour>=p.dueHour);
    for(const plan of ['return','slot']){
      const done=advance(select(second,plan+'_bye'));
      assert.equal(waiting(done).length,0);assert(done.mind.world.flags['shared_'+plan]);
      const eta=second.mind.instance.context.items.find(i=>i.tags.includes('shared_eta'))!;
      const held=apply(second,{type:'cognition',command:{type:'pin',itemId:eta.id}});
      const week=advance(select(held,plan+'_listen'));
      const [letter]=waiting(week);assert.equal(letter.dueHour,letter.createdHour+168);
      const last=reach(week,'share_outage_'+plan);
      assert(last.schedule!.hour>=letter.dueHour);assert.equal(last.interlude,'complete');
      const quote=nodeId(last)+'_quote';
      assert(!canChoose(contentFor(last.contentVersion),last.mind,quote));
      const unpinned=apply(last,{type:'cognition',command:{type:'pin',itemId:eta.id}});
      const lost=apply(unpinned,{type:'cognition',command:{type:'drop',itemId:eta.id}});
      assert(canChoose(contentFor(lost.contentVersion),lost.mind,quote));
      assert(lost.mind.world.flags['shared_'+plan]);
      const end=advance(select(lost,'watch'));assert.equal(waiting(end).length,0);
      assert.deepEqual(parseSave(JSON.stringify(createSave(end)),baseStory).life,end);
    }
  }
});

test('the merged thread alone does not qualify, and rereading never resets the first reading time',()=>{
  const start=reach(createLife(baseStory,43),'days_tickets');
  const merged=apply(start,{type:'read',entryId:'share_post_mod'});
  const end=reach(merged,'continuation');
  assert(!end.schedule!.seen.includes('share_housemates'));
  const root='share_post_agent';
  const read=apply(start,{type:'read',entryId:root});
  assert.throws(()=>apply(read,{type:'read',entryId:root}));
  const note=read.mind.instance.context.items.find(i=>i.sourceId===root)!;
  const dropped=apply(read,{type:'cognition',command:{type:'drop',itemId:note.id}});
  const reread=apply(dropped,{type:'read',entryId:root});
  assert.deepEqual(reread.schedule,read.schedule);
  assert.deepEqual(parseSave(JSON.stringify(createSave(reread)),baseStory).life,reread);
});

test('a due handover waits through a protected window, a full context and earlier mail',()=>{
  const start=reach(createLife(baseStory,43),'days_tickets');
  const first=reach(apply(start,{type:'read',entryId:'share_post_agent'}),'share_invite');
  const life=advance(select(first,'freeze'));
  const schedule=life.schedule!,window=readingWindow(life)!;
  const [letter]=waiting(life);
  schedule.hour=letter.dueHour;
  const spec={phase:'open',hours:0,channel:'mail',chance:1};
  const manifest=manifestFor(life.contentVersion),rng=schedule.rng;
  assert.equal(windowDecision(schedule,manifest,'busy',{...spec,protected:true},{},true,window),null);
  assert.equal(windowDecision(schedule,manifest,'full',spec,{},true,{...window,load:window.capacity-1}),null);
  assert.equal(letter.status,'pending');
  // Inject a competing due item only in this scheduler boundary test.
  schedule.commitments.push({...letter,id:'earlier',readingThread:undefined,deadlineHour:schedule.hour,deadlineHours:24});
  assert.equal(windowDecision(schedule,manifest,'first',spec,{},true,window)?.id,'earlier');
  assert.equal(letter.status,'pending');
  assert.equal(windowDecision(schedule,manifest,'second',spec,{},true,window)?.id,letter.id);
  assert.equal(letter.status,'delivered');assert.equal(schedule.rng,rng);
});
