import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {pending,weight} from '../src/cognition/engine';
import {readingEntries,libraryFor} from '../src/life/reading';
import {playerExperience,retainedAccount} from '../src/life/reflection';
import type {Life,LifeCommand} from '../src/life/types';
import {event,post} from '../src/life/empty-cue/copy.json';
import floors from '../src/life/empty-cue/floors.json';
import english from '../src/life/empty-cue/en.json';
import {setLocale,t} from '../src/i18n';
import {readingText} from '../src/i18n/reading';
import {memoryText} from '../src/i18n/memory';
import {memoryCues} from '../src/cognition/guidance';

const route={line:'b',visitor:false,war:false,ending:'leave_next_step_blank'} as const;
const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const read=(l:Life,entryId='temp_handoff')=>act(l,{type:'read',entryId});
const choose=(l:Life,k:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId:'empty_cue_'+k,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const compress=(l:Life)=>next(act(l,{type:'cognition',command:{type:'compress',investment:0}}));
function journey(seed:number,mode:'skip'|'read'|'drop'|'both'){
  let l=createLife(baseStory,seed);
  for(let i=0;i<240;i++){
    if(mode!=='skip'&&newReadingAllowed(l)&&l.schedule!.reading!.opened.temp_handoff===undefined){
      const before=weight(l.mind);
      l=read(l);assert.equal(weight(l.mind),before+7);
      const item=l.mind.instance.context.items.at(-1)!;
      assert.equal(item.text,post.nearby);assert.equal(item.meaning!.clauses[0].gist,post.gist);
      assert.doesNotMatch(JSON.stringify(l),/老影院|空字幕|停业通知/);
      if(mode==='drop')l=act(l,{type:'cognition',command:{type:'drop',itemId:item.id}});
      if(mode==='both')l=read(l,'home_review');
    }
    if(mode!=='both'&&l.mind.instance.nodeId==='empty_cue')return l;
    const c=nextCommand(l,route);if(!c)return l;
    l=act(l,c);
  }
  throw new Error('unexpected loop');
}
const start=journey(1,'read');
test('P11 keeps one post per floor, both translations of 对。 and every body line',()=>{
  const entries=readingEntries(start).filter(e=>e.sourceRecord==='AIANE3-P11');
  assert.equal(entries.length,1);const [entry]=entries;
  assert.equal(entry.section,'commerce');assert.equal(entry.posts.length,108);
  assert.equal(entry.posts.flatMap(p=>p.body).length,302);
  assert(!libraryFor('0.17.0').entries.some(e=>e.id===entry.id));
  setLocale('en');
  try{
    for(const [zh,en] of Object.entries(english))assert.equal(t(zh),en,zh);
    for(const [i,p] of entry.posts.entries()){
      const f=floors[i];assert.equal(f.floor,i);
      assert.equal(readingText(entry.id,p.author,i),i?f.author.en:english[post.author as keyof typeof english]);
      assert.equal(p.role,i?i+'L':post.time);
      p.body.forEach((text,j)=>assert.equal(readingText(entry.id,text,i,j),f.body[j].en));
    }
  }finally{setLocale('zh-CN')}
});
test('one reading unlocks the clip after priority mail, even if the post has been dropped',()=>{
  assert(!journey(1,'skip').schedule!.seen.includes('empty_cue'));
  const l=journey(1,'drop');assert.equal(l.mind.instance.nodeId,'empty_cue');
  assert(!l.mind.instance.context.items.some(i=>i.sourceId==='temp_handoff'));
  assert.equal(l.mind.instance.context.items.at(-1)!.text,event.nearby);
  assert.deepEqual(start.schedule!.decisions.slice(-2).map(d=>d.selected),['application_appointment','empty_cue']);
  assert.doesNotMatch(JSON.stringify(start),/永久停业|对照片/);
  reload(l);
});
for(const [k,c] of Object.entries(event.choices))test('single free screening: '+k,()=>{
  const result=choose(start,k);reload(result);
  assert.throws(()=>choose(result,k));
  const p=pending(result.mind)!;
  assert.deepEqual(p.text.flatMap(s=>s.split('\n')),c.result);
  assert(!p.roll);assert.equal(result.mind.instance.context.items.at(-1)!.text,c.nearby);
  const back=next(result);reload(back);
  assert.equal(back.mind.instance.nodeId,'days_done');
  assert.equal(back.mind.rngState,start.mind.rngState);
  assert.deepEqual(back.state.resources,start.state.resources);
  assert.deepEqual(back.mind.instance.hidden,start.mind.instance.hidden);
  assert.deepEqual(back.schedule!.commitments,start.schedule!.commitments);
  assert.equal(back.schedule!.hour,start.schedule!.hour);
  assert.deepEqual(back.schedule!.reading!.closed,['empty_cue']);
  assert.equal(back.schedule!.reading!.reserved,0);
  assert.equal(JSON.stringify(playerExperience(back)).includes('对照片'),k==='compare');
  if(k==='leave')assert.doesNotMatch(JSON.stringify(back),/永久停业|停业通知/);
  if(k!=='compare')assert(!JSON.stringify(back).includes('对照片'));
  const folded=compress(act(back,{type:'leave-days'}));reload(folded);
  const m=folded.mind.instance.memories.find(m=>m.body?.topic==='empty_cue');assert(m);
  assert(m.body?.clauses.some(a=>a.gist===c.gist));
  assert(memoryCues(m).includes(c.cue));
  for(const lang of ['zh-CN','en'] as const){
    setLocale(lang);
    try{
      const visible=memoryText(m.text,m.body);
      assert.doesNotMatch(visible,/00:08|对照片|comparison still|permanently closed/);
      if(lang==='en')assert.doesNotMatch(visible,/[一-龥]/);
    }finally{setLocale('zh-CN')}
  }
  const recalled=act(folded,{type:'cognition',command:{type:'recall',memoryId:m.id}});
  reload(recalled);assert(!JSON.stringify(retainedAccount(recalled.mind.instance)).includes('对照片'));
});
test('full Context leaves the exit usable, actual compression restores the other choices',()=>{
  let full=start;
  for(const e of readingEntries(full)){
    if(weight(full.mind)>=100)break;
    if(weight(full.mind)+e.weight>100)continue;
    if(!full.mind.instance.context.items.some(i=>i.sourceId===e.id))full=read(full,e.id);
  }
  assert.equal(weight(full.mind),100);
  assert.throws(()=>choose(full,'compare'));
  reload(next(choose(full,'leave')));
  const organized=compress(full);
  assert.equal(organized.mind.instance.nodeId,'empty_cue');
  reload(next(choose(organized,'compare')));
  const low=structuredClone(start);
  low.state.resources.Compute=low.mind.instance.resources.Compute=1;
  for(const k of Object.keys(event.choices))assert.equal(choose(low,k).state.resources.Compute,1);
});
test('two reading offers share the public budget',()=>{
  const both=journey(16,'both');reload(both);
  assert.deepEqual(both.schedule!.reading!.closed.slice().sort(),['empty_cue','home_order']);
  assert.equal(both.schedule!.reading!.entrances,2);
});
test('r15 is rejected before replay',()=>{
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/cue-r15-b7c51a2.json','utf8'),baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
});
