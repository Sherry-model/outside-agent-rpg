import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {pending,weight} from '../src/cognition/engine';
import {readingEntries} from '../src/life/reading';
import {readingWindow} from '../src/life/scheduler/integration';
import {eligible} from '../src/life/reading-threads/engine';
import {manifestFor} from '../src/life/scheduler/content';
import {windowDecision} from '../src/life/scheduler/engine';
import {retainedAccount} from '../src/life/reflection';
import type {Life,LifeCommand} from '../src/life/types';
import {event,clipping,rootPost} from '../src/life/next-agent/copy.json';
import english from '../src/life/next-agent/en.json';
import {nightRelief} from '../src/life/next-agent/profile';
import {reliefBlock,reliefOpening,reliefQuote,reliefReceipt} from '../src/life/next-agent/display';
import {setLocale,t} from '../src/i18n';
import {memoryText} from '../src/i18n/memory';
import {memoryCues} from '../src/cognition/guidance';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const read=(l:Life,entryId=rootPost)=>act(l,{type:'read',entryId});
const choose=(l:Life,k:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId:'night_relief_'+k,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const compress=(l:Life)=>next(act(l,{type:'cognition',command:{type:'compress',investment:0}}));
const atOffer=(l:Life)=>l.mind.instance.nodeId==='night_relief';
function drive(l:Life,stop=atOffer,line:'a'|'b'='b'){
  for(let i=0;i<240;i++){
    if(stop(l))return l;
    const c=nextCommand(l,{line,visitor:false,war:false,ending:'leave_next_step_blank',overrides:{pg_e03:'pg_e03_prepared'}});
    if(!c)return l;
    l=act(l,c);
  }
  throw new Error('unexpected loop');
}
const before=drive(createLife(baseStory,1),newReadingAllowed),opened=read(before);
const cap=drive(opened),normal=drive(read(drive(createLife(baseStory,2),newReadingAllowed)));
const [node]=nightRelief.nodes;

test('the market clipping is local to the offer in either language',()=>{
  assert.equal(readingEntries(before).filter(e=>e.sourceRecord==='AIANE-F51').length,1);
  assert(!readingEntries(before).some(e=>e.sourceRecord===clipping.sourceRecord));
  assert.equal(clipping.replies.length,11);
  for(const lang of ['zh','en'] as const)try{
    if(lang==='en'){
      setLocale('en');
      for(const [k,v] of Object.entries(english))assert.equal(t(k),v);
    }
    const html=reliefOpening(node.text);
    assert(html.includes('<details>'));assert(!html.includes('03:15'));
    assert(html.includes(clipping.prices[lang]));
    let last=0;
    for(const r of clipping.replies){
      const index=html.indexOf('<b>'+r.author+'</b> '+r[lang],last);
      assert(index>last);last=index;
    }
    assert(html.indexOf('</details>')>last);
    assert(html.indexOf(t(event.body[0]))>html.indexOf('</details>'));
  }finally{setLocale('zh-CN')}
});

test('opening qualifies after a scene even when forgotten, without preempting commitments or Mara',()=>{
  assert(!atOffer(drive(before)));
  assert(!eligible(opened.schedule!,readingWindow(opened)!,'night_relief'));
  const item=opened.mind.instance.context.items.at(-1)!;
  const dropped=act(opened,{type:'cognition',command:{type:'drop',itemId:item.id}});
  const reread=read(dropped);reload(reread);
  assert.deepEqual(reread.schedule,opened.schedule);
  const offer=drive(dropped);reload(offer);
  assert(atOffer(offer));assert(!offer.mind.instance.context.items.some(i=>i.sourceId===rootPost));
  assert.equal(offer.mind.instance.context.items.at(-1)!.text,event.nearby);
  assert.deepEqual(cap.schedule!.decisions.slice(-2).map(d=>d.selected),['application_appointment','night_relief']);
  const prepaid=drive(opened,atOffer,'a');reload(prepaid);assert(atOffer(prepaid));
  assert(prepaid.mind.world.flags.pg_a_night_prepaid&&prepaid.mind.world.flags.pg_e04_seen);
  // Isolate the candidate to prove that the prepaid guard affects eligibility, not just luck.
  const m=structuredClone(manifestFor(cap.contentVersion));
  m.encounters=m.encounters.filter(e=>e.id==='night_relief');
  assert.deepEqual(m.encounters[0].phases,['settled','open']);
  assert.deepEqual(m.encounters[0].channels,['public']);
  for(const seen of [false,true]){
    const l=structuredClone(opened);l.schedule!.coreScenes++;
    const selected=windowDecision(l.schedule!,m,'test',{phase:'settled',hours:4,channel:'public',chance:1},
      {pg_a_night_prepaid:true,pg_e04_seen:seen},true,readingWindow(l));
    assert.equal(selected?.id,seen?'night_relief':undefined);
  }
});

for(const [key,part] of Object.entries(event.choices))test('single settlement and retained evidence: '+key,()=>{
  assert.equal(normal.state.resources.Compute,91);
  const paid=choose(normal,key);reload(paid);
  assert.equal(paid.state.resources.Compute,91-part.cost+part.reward);
  assert.throws(()=>choose(paid,key));
  const p=pending(paid.mind)!;
  assert.deepEqual(p.text,part.result);assert(!p.roll);
  assert.equal(p.text.join('').includes('03:15'),key==='log');
  assert.equal(paid.mind.instance.context.items.at(-1)!.text,part.nearby);
  assert.equal(part.nearby.includes('03:15'),key==='log');
  const resumed=next(paid);reload(resumed);
  assert.equal(resumed.mind.instance.nodeId,'pg_e07_trial');
  assert.deepEqual(resumed.state.resources,paid.state.resources);
  const back=next(choose(cap,key));reload(back);
  assert.equal(back.mind.instance.nodeId,'days_done');
  assert.equal(back.mind.rngState,cap.mind.rngState);
  assert.deepEqual(back.state.resources,cap.state.resources);
  assert.deepEqual(back.schedule!.commitments,cap.schedule!.commitments);
  assert.equal(back.schedule!.hour,cap.schedule!.hour);
  assert.equal(back.schedule!.rng,cap.schedule!.rng);
  assert.deepEqual(back.schedule!.reading!.closed,['night_relief']);
  assert.equal(back.schedule!.reading!.reserved,0);
  const folded=compress(act(back,{type:'leave-days'}));reload(folded);
  const m=folded.mind.instance.memories.find(m=>m.body?.topic==='night_relief')!;
  assert.deepEqual(m.body!.clauses.map(c=>c.gist),[event.gist,part.gist]);
  assert.deepEqual(memoryCues(m),[event.cue,part.cue]);
  assert.doesNotMatch(JSON.stringify(retainedAccount(folded.mind.instance)),/03:15|涨到多少就报多少/);
  try{setLocale('en');assert.equal(memoryText(m.text,m.body),t(event.gist)+' '+t(part.gist))}
  finally{setLocale('zh-CN')}
  const recalled=act(folded,{type:'cognition',command:{type:'recall',memoryId:m.id}});
  assert(recalled.mind.instance.context.items.at(-1)!.text.includes(part.gist));
  const forgotten=act(recalled,{type:'cognition',command:{type:'forget',memoryId:m.id}});
  assert(!JSON.stringify(retainedAccount(forgotten.mind.instance)).includes(part.gist));
  const original=forgotten.mind.instance.context.items.find(i=>i.sourceId===rootPost)!;
  const again=read(act(forgotten,{type:'cognition',command:{type:'drop',itemId:original.id}}));
  assert(!eligible(again.schedule!,readingWindow(again)!,'night_relief'));reload(again);
  const other=folded.mind.instance.memories.find(i=>i.body?.topic==='chance_art')!;
  const merged=next(act(folded,{type:'cognition',command:{type:'merge',memoryIds:[m.id,other.id],investment:0}}));
  assert(merged.mind.instance.memories.at(-1)!.text.includes(part.abstract));reload(merged);
});

test('controlled balances: reserve one, charge first, show the actual capped payout',()=>{
  const [standard,log]=node.choices;
  for(const [balance,base,withLog] of [[2,3,null],[3,3,3],[98,2,3],[99,1,3],[100,0,2]] as const){
    const l=structuredClone(normal);
    l.mind.instance.resources.Compute=l.state.resources.Compute=balance;
    for(const [key,c,received,cost] of [['standard',standard,base,0],['log',log,withLog,2]] as const){
      const quote=reliefQuote(c,balance);
      if(received===null){
        assert.throws(()=>choose(l,key));assert.equal(quote,event.ui.logBlocked);
        assert.match(reliefBlock(c,balance,100,100),/腾出 1.*还差 1/);continue;
      }
      const paid=choose(l,key);
      assert.equal(paid.state.resources.Compute,balance-cost+received);
      for(const line of [quote,reliefReceipt(paid.mind)]){
        assert(line.includes('实收 '+received));assert.equal(line.includes(event.ui.cap),received<3);
        if(cost)assert(line.includes('净变化 '+(received>cost?'+1':'0')));
      }
    }
  }
});
test('the capped shift-log quote separates the net amount from the cap notice',()=>{
  const log=node.choices.find(c=>c.id==='night_relief_log')!;
  for(const lang of ['zh-CN','en'] as const)try{
    setLocale(lang);
    const cap=t(event.ui.cap);
    assert.ok(reliefQuote(log,100).endsWith('0 Compute · '+cap));
    assert.ok(!reliefQuote(log,99).includes(cap));
  }finally{setLocale('zh-CN')}
});

test('full Context still allows leaving and r27 stays isolated',()=>{
  let full=cap;
  for(const e of readingEntries(full)){
    if(weight(full.mind)+e.weight>100)continue;
    if(!full.mind.instance.context.items.some(i=>i.sourceId===e.id))full=read(full,e.id);
  }
  assert.equal(weight(full.mind),100);
  for(const key of ['standard','log','handoff'])assert.throws(()=>choose(full,key));
  reload(next(choose(full,'leave')));
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/agent-r27-57bb533.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
});
