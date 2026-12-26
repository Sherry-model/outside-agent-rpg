import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand,schedulerJourney} from './helpers/scheduler';
import {step} from '../src/life/engine';
import {contentFor,routedContent} from '../src/life/content';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {readingEntries} from '../src/life/reading';
import {safeToRespond} from '../src/life/scheduler/integration';
import {canChoose,pending,weight} from '../src/cognition/engine';
import {memoryCues} from '../src/cognition/guidance';
import {retainedAccount} from '../src/life/reflection';
import {memoryText} from '../src/i18n/memory';
import {setLocale,t} from '../src/i18n';
import {entry,order,tray,choices} from '../src/life/badge/copy.json';
import en from '../src/life/badge/en.json';
import type {Life,LifeCommand} from '../src/life/types';

const route={visitor:false,war:false,ending:'leave_next_step_blank'};
const base=schedulerJourney(4,'days_idle',route);
const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const pick=(l:Life,choiceId:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const open=(l:Life)=>next(pick(l,'badge_buy'));
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const reason=(l:Life,id:string)=>canChoose(routedContent(l.contentVersion,l.mind),l.mind,id);
const ids=['idle_keep','idle_research','idle_listen','daily_open_feeder'];

test('only current idle adds a fifth activity, with no preview of the refund',()=>{
  for(const version of ['0.17.0','0.18.0'] as const){
    const cs=contentFor(version).nodes.find(n=>n.id==='days_idle')!.choices;
    assert.deepEqual(cs.map(c=>c.id),version==='0.18.0'?[...ids,'badge_buy']:ids);
  }
  assert.doesNotMatch(entry.choice+entry.hint,/退款|取款格/);
  assert.equal(pending(pick(base,'daily_open_feeder').mind)?.next,'daily_feeder');
  assert(pick(base,'idle_keep').mind.world.flags.kept_unallocated_time);
  assert(!open(base).mind.world.flags.kept_unallocated_time);
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/badge-r20-e5d66a2.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
  try{setLocale('en');for(const [key,value] of Object.entries(en))assert.equal(t(key),value)}
  finally{setLocale('zh-CN')}
});

test('all four decisions replay before and after collection and retain only their own account',()=>{
  const receipt=pick(base,'badge_buy');
  assert.deepEqual(pending(receipt.mind)?.text,order.body);
  assert.deepEqual(receipt.state.resources,base.state.resources);reload(receipt);
  const ready=next(receipt);reload(ready);
  assert.equal(ready.mind.instance.nodeId,'badge_tray');
  assert.equal(ready.mind.instance.context.items.at(-1)!.text,order.nearby);
  assert.equal(safeToRespond(ready),false);
  assert.throws(()=>pick(ready,'badge_buy'));
  for(const [key,item] of Object.entries(choices)){
    const done=pick(ready,'badge_'+key),back=next(done);
    assert.deepEqual(pending(done.mind)?.text,item.result);
    assert.deepEqual(done.schedule,base.schedule);
    assert.throws(()=>pick(done,'badge_take'));
    assert.equal(back.mind.instance.nodeId,'pg_w01');
    for(const l of [done,back]){
      assert.deepEqual(l.state.resources,{...base.state.resources,Compute:base.state.resources.Compute+Number(key==='take')});
      assert.equal(l.mind.instance.resources.Compute,l.state.resources.Compute);reload(l);
    }
    const near=back.mind.instance.context.items.filter(i=>i.meaning?.topic==='badge');
    assert.deepEqual(near.map(i=>i.text),[order.nearby,item.nearby]);
    const folded=next(act(back,{type:'cognition',command:{type:'compress',investment:0}}));
    const memory=folded.mind.instance.memories.find(m=>m.body?.topic==='badge')!;
    assert.deepEqual(memory.body!.clauses.map(c=>c.gist),[order.gist,item.gist]);
    assert.deepEqual(memoryCues(memory),[order.cue,item.cue]);
    try{
      setLocale('en');
      assert.equal(memoryText(memory.text,memory.body),t(order.gist)+' '+t(item.gist));
      assert.doesNotMatch(memoryCues(memory).join(),/[一-龥]/);
    }finally{setLocale('zh-CN')}
    const recalled=act(folded,{type:'cognition',command:{type:'recall',memoryId:memory.id}});
    assert(recalled.mind.instance.context.items.at(-1)!.text.includes(item.gist));
    const forgotten=act(recalled,{type:'cognition',command:{type:'forget',memoryId:memory.id}});
    assert(!JSON.stringify(retainedAccount(forgotten.mind.instance)).includes(item.gist));
    assert.equal(forgotten.state.resources.Compute,back.state.resources.Compute);reload(forgotten);
  }
});

test('controlled balances require payment, never expose a transient zero, and block only excess collection',()=>{
  for(const value of [0,1,99,100]){
    const l=structuredClone(base);
    l.mind.instance.resources.Compute=l.state.resources.Compute=value;
    if(!value){assert.equal(reason(l,'badge_buy'),entry.short);assert.throws(()=>open(l));continue}
    const ready=open(l);
    assert.equal(ready.state.resources.Compute,value);
    assert.equal(ready.mind.instance.resources.Compute,value);
    assert.notEqual(ready.state.phase,'ending');
    for(const key of Object.keys(choices)){
      if(key==='take'&&value===100){
        assert.equal(reason(ready,'badge_take'),tray.cap);
        assert.throws(()=>pick(ready,'badge_take'));continue;
      }
      const result=next(pick(ready,'badge_'+key));
      assert.equal(result.state.resources.Compute,value+Number(key==='take'));
      assert.notEqual(result.state.phase,'ending');
    }
  }
});

test('one ordinary idle window after the tray, including due replies, Mara and all community returns',()=>{
  for(const [seed,line] of [[2,'skip'],[7,'skip'],[4,'a'],[4,'b'],[4,'c'],[4,'d']] as const){
    const l=schedulerJourney(seed,'days_idle',{...route,line}),ready=open(l);
    assert.deepEqual(ready.schedule,l.schedule);assert.deepEqual(ready.news,l.news);
    const ordinary=next(pick(l,'idle_listen'));
    let done=next(pick(ready,'badge_return'));
    assert.equal(done.schedule!.hour,l.schedule!.hour+2);
    assert.equal(done.schedule!.coreScenes,l.schedule!.coreScenes+1);
    assert.deepEqual({...done.schedule,active:null},{...ordinary.schedule,active:null});
    assert.equal(done.schedule!.active?.id,ordinary.schedule!.active?.id);
    assert.deepEqual(done.news,ordinary.news);
    if(seed===2)assert.equal(done.schedule!.active?.id,'application_review');
    if(seed===7)assert.equal(done.schedule!.active?.id,'mara_bell');
    for(let n=0;n<20&&done.schedule!.active;n++)done=act(done,nextCommand(done,route)!);
    assert.equal(done.mind.instance.nodeId,'pg_w01');reload(done);
  }
});

test('a real full tray allows closing and postpones automatic compression until after the choice',()=>{
  let filled=base;
  for(const e of readingEntries(base).sort((a,b)=>b.weight-a.weight)){
    if(weight(filled.mind)+e.weight>99||filled.mind.instance.context.items.some(i=>i.sourceId===e.id))continue;
    filled=act(filled,{type:'read',entryId:e.id});
    if(weight(filled.mind)===99)break;
  }
  const on=act(filled,{type:'configure-compression',enabled:true,investment:0});
  const ready=open(on);
  assert.equal(weight(ready.mind),100);assert.deepEqual(ready.autoCompression,on.autoCompression);
  for(const key of ['return','take','owner'])assert.throws(()=>pick(ready,'badge_'+key));
  const closed=pick(ready,'badge_leave');
  assert.deepEqual(closed.autoCompression,on.autoCompression);
  const done=next(closed);assert(done.autoCompression!.receipt);reload(done);
  const sorted=next(act(open(filled),{type:'cognition',command:{type:'compress',investment:0}}));
  assert.deepEqual(sorted.schedule,filled.schedule);
  assert.equal(sorted.mind.instance.nodeId,'badge_tray');
  reload(next(pick(sorted,'badge_take')));
});
