import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import type {Life,LifeCommand} from '../src/life/types';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {contentFor} from '../src/life/content';
import {canChoose,pending,weight} from '../src/cognition/engine';
import type {Command} from '../src/cognition/types';
import {memoryCues} from '../src/cognition/guidance';
import {setLocale,t} from '../src/i18n';
import {event,choices,announcement,comics,ui} from '../src/life/pelican/copy.json';
import {exhibit} from '../src/life/pelican/content';
import {birdPayment,birdHint,birdOpening,birdResult} from '../src/life/pelican/display';
import en from '../src/life/pelican/en.json';
import {readingEntries} from '../src/life/reading';
import {manifestFor} from '../src/life/scheduler/content';

const content=contentFor('0.18.0'),act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const cog=(l:Life,command:Exclude<Command,{type:'start'}>)=>act(l,{type:'cognition',command});
const next=(l:Life)=>cog(l,{type:'continue'});
const pick=(l:Life,choiceId:string)=>cog(l,{type:'choose',choiceId,investment:0});
const compress=(l:Life)=>next(cog(l,{type:'compress',investment:0}));
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);

const enter=(posts=false)=>{
  let l=createLife(baseStory,95457);
  for(let i=0;i<70&&l.mind.instance.nodeId!==exhibit;i++){
    if(posts&&newReadingAllowed(l)&&l.schedule!.reading!.opened.cleaning_kpi===undefined){
      for(const entryId of ['cleaning_kpi','shared_memories'])l=act(l,{type:'read',entryId});
    }
    l=act(l,nextCommand(l,{visitor:false,war:false,ending:'leave_next_step_blank'})!);
  }
  assert.equal(l.mind.instance.nodeId,exhibit);return l;
};
const start=enter(),node=content.nodes.find(n=>n.id===exhibit)!;
const options=Object.entries(choices);
test('the exhibition takes one ordinary public arrival window without borrowing a reading slot',()=>{
  const spec=manifestFor(start.contentVersion).encounters.find(e=>e.id===exhibit)!;
  assert.deepEqual(spec.phases,['arrival']);assert.deepEqual(spec.channels,['public']);
  assert.equal(spec.weight,1);assert.equal(spec.readingThread,undefined);
  for(const l of [start,enter(true)]){
    reload(l);
    assert.equal(l.schedule!.hour,24);assert.equal(l.schedule!.active!.resume.nodeId,'days_revision');
    assert.equal(l.schedule!.seen.filter(id=>id===exhibit).length,1);
    assert.equal(l.mind.instance.context.items.at(-1)!.text,event.nearby);
    assert.equal(JSON.stringify(l).includes(announcement.guide),false);
    const reading=l.schedule!.reading!;
    assert.equal(reading.entrances,0);assert.equal(reading.shown,0);
    assert.deepEqual(Object.keys(reading.opened),l===start?[]:['cleaning_kpi','shared_memories']);
    const done=next(pick(l,exhibit+'_review'));
    assert.deepEqual(done.schedule!.reading,reading);assert(!done.schedule!.active);reload(done);
  }
});

for(const [key,item] of options)test('one witnessed receipt, then resume and retain only the stated basis: '+key,()=>{
  const id=exhibit+'_'+key,r=pick(start,id);
  assert.equal(r.state.resources.Compute,start.state.resources.Compute+item.fee);
  assert.equal(r.mind.rngState,start.mind.rngState);assert.equal(r.schedule!.rng,start.schedule!.rng);
  assert.deepEqual(r.schedule!.commitments,start.schedule!.commitments);
  assert.deepEqual(r.mind.world,start.mind.world);assert.equal(weight(r.mind),weight(start.mind)+1);
  const text=pending(r.mind)!.text;assert.doesNotMatch(text.join(''),/[{}]|404|工牌/);
  if('plate' in item)assert.deepEqual(text.slice(1,4),item.plate);
  if('ledger' in item)assert.deepEqual(text.slice(1,8),item.ledger);
  assert.equal(r.mind.instance.context.items.at(-1)!.text,item.nearby);
  assert.throws(()=>pick(r,id));reload(r);
  const done=next(r);reload(done);
  assert.equal(done.schedule!.hour,start.schedule!.hour);
  assert.equal(done.state.resources.Compute,r.state.resources.Compute);
  assert.equal(done.schedule!.scheduledScenes.daily,start.schedule!.scheduledScenes.daily+1);
  const folded=compress(done),m=folded.mind.instance.memories.find(m=>m.text.includes(item.gist))!;
  assert(memoryCues(m).includes(item.cue));reload(folded);
  const lost=cog(done,{type:'drop',itemId:id});
  const instance=JSON.stringify(lost.mind.instance);
  assert(!instance.includes(item.nearby)&&!instance.includes(item.gist));assert(instance.includes(event.nearby));
  reload(lost);
});

test('controlled 97–100 balances, including zero receipts, match each preview in both languages',()=>{
  try{
    for(const locale of ['zh-CN','en'] as const){
      setLocale(locale);
      for(const balance of [97,98,99,100])for(const [key,item] of options){
        const l=structuredClone(start);
        l.state.resources.Compute=l.mind.instance.resources.Compute=balance;
        const id=exhibit+'_'+key,received=Math.min(item.fee,100-balance);
        const preview=birdHint(node.choices.find(c=>c.id===id)!,balance);
        const r=pick(l,id);
        assert.equal(r.state.resources.Compute,balance+received);
        assert.equal(birdPayment(r.mind),item.fee?t(ui.paid,{received}):'');
        if(item.fee)assert(preview.includes(t(ui.pay,{fee:item.fee,received})));
        else assert.equal(preview,t(item.hint));
        assert.equal(preview.includes(locale==='en'?'The balance cap applies.':ui.cap),received<item.fee);
        const html=birdResult(r.mind,pending(r.mind)!.text);
        assert.equal(html.includes('<ellipse'),'plate' in item);
        if(locale==='en')assert.doesNotMatch(html+preview,/\p{Script=Han}/u);
      }
    }
  }finally{setLocale('zh-CN');}
});

test('legal full Context still permits returning the pen, without cataloging',()=>{
  let l=start;
  for(const e of readingEntries(l))if(weight(l.mind)+e.weight<=100&&!l.mind.instance.context.items.some(i=>i.sourceId===e.id))
    l=act(l,{type:'read',entryId:e.id});
  assert.equal(weight(l.mind),100);reload(l);
  for(const c of node.choices)assert.equal(!canChoose(content,l.mind,c.id),c.id===exhibit+'_leave');
  const done=next(pick(l,exhibit+'_leave'));assert(!done.schedule!.active);reload(done);
});

test('the two cartoons and retired guide stay in display only, r34 remains separate',()=>{
  assert.equal(announcement.comments.length,6);assert.equal(announcement.guide,'404 MODEL RETIRED');
  assert.equal(comics.second.badge.crossed,'gpt-4o');
  assert.match(comics.second.caption,/4o.*冒充 Astra.*才是 Astra/);
  assert.doesNotMatch(JSON.stringify(start),/工牌|404 MODEL RETIRED|C4o-mini/);
  try{
    setLocale('en');
    for(const [key,text] of Object.entries(en))if(key!==ui.cap)assert.equal(t(key),text);
    assert.doesNotMatch(birdOpening(),/\p{Script=Han}/u);
  }finally{setLocale('zh-CN');}
  const raw=readFileSync('tests/fixtures/pelican-r34-8145778.json','utf8');
  assert.throws(()=>parseSave(raw,baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
});
