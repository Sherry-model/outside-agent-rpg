import assert from 'node:assert/strict';
import test from 'node:test';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {readingEntries} from '../src/life/reading';
import {createSave,parseSave} from '../src/life/saves';
import {pending,weight} from '../src/cognition/engine';
import type {Life,LifeCommand} from '../src/life/types';
import {pay,settle} from '../src/life/big-cat/bill';
import {catRecord,catReceipt} from '../src/life/big-cat/ui';
import {setLocale} from '../src/i18n';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const choose=(l:Life,key:string,investment=0)=>act(l,{type:'cognition',command:{type:'choose',choiceId:'cat_'+key,investment}});
const cont=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const turn=(l:Life,key:string)=>cont(choose(l,key));
const replay=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
function arrive(seed:number){
  let l=createLife(baseStory,seed);
  for(let i=0;i<200;i++){
    if(l.mind.instance.nodeId==='cat_job')return l;
    l=act(l,nextCommand(l,{visitor:false,war:false,ending:'leave_next_step_blank'})!);
  }
  throw Error('Missing offer');
}
function fill(l:Life){
  for(const e of readingEntries(l)){
    if(weight(l.mind)>=85)break;
    if(!l.mind.instance.context.items.some(x=>x.sourceId===e.id))l=act(l,{type:'read',entryId:e.id});
  }
  return l;
}
test('two rates and four legal roll bands settle once, with cap after offset',()=>{
  for(const [seed,stress,result,high,low] of [[8,false,'critical',18,8],[3,false,'success',16,6],[121,true,'failure',-2,-12],[77,true,'fumble',-20,-30]] as const){
    const start=arrive(seed);
    for(const [key,net] of [['take_high',high],['take_low',low]] as const){
      let pre=turn(start,key);
      if(stress)pre=fill(pre);
      const launched=choose(pre,'launch'),bill=launched.catBill!;
      assert.equal(bill.roll.result,result);
      assert.equal(bill.roll.stressed,stress);
      assert.equal(bill.roll.base,60);
      assert.equal(bill.roll.support,0);
      assert.equal(bill.incomeBeforeCap-bill.balance,net);
      assert.equal(bill.credited+bill.capExcluded,Math.max(0,net));
      assert.equal(launched.state.resources.Compute,Math.min(100,pre.state.resources.Compute+Math.max(net,0)));
      assert.equal(launched.schedule!.hour,start.schedule!.hour+2);
      assert.equal(launched.schedule!.rng,start.schedule!.rng);
      assert.equal(launched.mind.history.filter(h=>h.sourceId.endsWith('/cat_launch')).length,1);
      assert.deepEqual(pending(launched.mind)?.roll,bill.roll);
      const capped=settle(bill.tier,bill.roll,false,100);
      assert.equal(capped.credited,0);
      assert.equal(capped.balance,bill.balance);
      replay(launched);
      const page=cont(launched);
      assert(!catReceipt(page).includes('{'));
      if(key==='take_high')assert.throws(()=>choose(page,'dispute'));
      const done=turn(page,net<0?'defer':'finish');
      assert.equal(done.schedule!.hour,launched.schedule!.hour);
      assert.equal(done.mind.rngState,launched.mind.rngState);
      assert.equal(done.mind.instance.nodeId,'days_done');
      assert.equal(done.schedule!.seen.filter(x=>x==='cat_job').length,1);
      assert.deepEqual(done.catBill,bill);
      replay(done);
    }
  }
});
test('free terms, questions, switching and cancellation preserve the original window',()=>{
  const start=arrive(3);
  let pre=turn(start,'take_low');
  for(const k of ['inspect','question','take_low_after_read','switch_high','inspect','back'])pre=turn(pre,k);
  assert.equal(pre.mind.instance.nodeId,'cat_high');
  assert.equal(pre.mind.instance.context.items.filter(i=>i.sourceId==='cat_contract').length,1);
  assert.equal(pre.mind.rngState,start.mind.rngState);
  assert.equal(pre.schedule!.hour,start.schedule!.hour);
  const shot=choose(pre,'launch',12);
  assert(shot.catBill!.checked);
  assert.equal(shot.state.resources.Compute,start.state.resources.Compute-12+shot.catBill!.credited);
  replay(shot);
  for(const l of [start,pre]){
    const done=turn(l,'decline');
    assert(!done.catBill);
    assert.deepEqual(done.state.resources,start.state.resources);
    assert.equal(done.schedule!.hour,start.schedule!.hour);
    replay(done);
  }
});
test('disputing a claim survives compression and forgetting, and later payment closes only once',()=>{
  const page=cont(choose(fill(turn(arrive(77),'take_low')),'launch'));
  assert.equal(page.catBill!.checked,false);
  const paid=turn(page,'pay');
  assert.equal(paid.catBill!.paid,30);
  assert.equal(paid.state.resources.Compute,page.state.resources.Compute-30);
  replay(paid);
  let l=act(turn(page,'dispute'),{type:'leave-days'});
  assert(l.catBill!.disputed);
  l=cont(act(l,{type:'cognition',command:{type:'compress',investment:0}}));
  for(const m of l.mind.instance.memories.filter(m=>m.body?.topic.startsWith('cat_'))){
    l=act(l,{type:'cognition',command:{type:'forget',memoryId:m.id}});
  }
  assert.equal(l.catBill!.balance,30);
  replay(l);
  const tampered=createSave(l);
  tampered.life.catBill!.balance=0;
  assert.throws(()=>parseSave(JSON.stringify(tampered),baseStory),/快照/);
  assert(!catRecord(l).includes('动物接触、扑击'));
  l=act(l,{type:'cat-record',action:'terms'});
  assert(catRecord(l).includes('动物接触、扑击'));
  const before=l.state.resources.Compute;
  l=act(l,{type:'cat-record',action:'pay'});
  assert.equal(l.state.resources.Compute,before-30);
  assert.equal(l.catBill!.balance,0);
  assert(l.catBill!.disputed);
  assert.throws(()=>act(l,{type:'cat-record',action:'pay'}));
  replay(l);
  setLocale('en');
  try{assert(!/[\u4e00-\u9fff]|\{/.test(catRecord(l)+catReceipt(page)));}finally{setLocale('zh-CN');}
});
test('insufficient resources and full context allow leaving, with the claim preserved',()=>{
  const l=cont(choose(fill(turn(arrive(77),'take_low')),'launch'));
  l.mind.instance.resources.Compute=30;
  assert.throws(()=>choose(l,'pay'));
  assert.throws(()=>pay(l.catBill!,30));
  assert.equal(pay(structuredClone(l.catBill!),31),1);
  l.mind.instance.context.capacity=weight(l.mind);
  assert.equal(turn(l,'defer').catBill!.balance,30);
});
test('appointments stay queued during filming, and an ending leaves unpaid repairs on the record',()=>{
  const pre=turn(arrive(3),'take_high');
  const s=pre.schedule!;
  s.commitments.push({id:'deadline',role:'branch',title:'deadline',afterHours:1,afterScenes:0,
    mode:'missable',channels:['public'],sequence:s.commitments.length,createdHour:s.hour,
    dueHour:s.hour+1,deadlineHours:1,deadlineHour:s.hour+1,dueScene:s.scenes,deferredHours:0,status:'pending'});
  const page=turn(pre,'launch');
  assert.equal(page.schedule!.active?.id,'cat_job');
  const item=page.schedule!.commitments.at(-1)!;
  assert.equal(item.status,'pending');
  assert.equal(item.deferredHours,1);
  assert.equal(item.deadlineHour,s.hour+2);
  assert.throws(()=>act(page,{type:'respond',promiseId:'deadline'}));
  assert.equal(turn(page,'finish').schedule!.commitments.at(-1)!.status,'pending');

  let l=turn(turn(fill(turn(arrive(77),'take_low')),'launch'),'defer');
  for(let i=0;i<100&&l.state.phase!=='ending';i++){
    l=act(l,nextCommand(l,{visitor:false,war:false,ending:'leave_next_step_blank'})!);
  }
  assert.equal(l.state.phase,'ending');
  assert.equal(l.catBill!.balance,30);
  assert.throws(()=>act(l,{type:'cat-record',action:'pay'}));
  replay(l);
});
