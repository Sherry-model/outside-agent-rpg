import test from 'node:test';
import assert from 'node:assert/strict';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {createSave,parseSave} from '../src/life/saves';
import {pending,weight} from '../src/cognition/engine';
import {readingEntries} from '../src/life/reading';
import type {Life} from '../src/life/types';
import {event,post} from '../src/life/cat-review/copy.json';
import {orderResult} from '../src/life/cat-review/presentation';
import {memoryText} from '../src/i18n/memory';
import {getLocale,setLocale} from '../src/i18n';

const route={line:'b',visitor:false,war:false,ending:'leave_next_step_blank'} as const;
const read=(l:Life,entryId='home_review')=>step(baseStory,l,{type:'read',entryId});
const pick=(l:Life,k:string)=>step(baseStory,l,{type:'cognition',command:{type:'choose',choiceId:'home_order_'+k,investment:0}});
const next=(l:Life)=>step(baseStory,l,{type:'cognition',command:{type:'continue'}});
const reload=(l:Life)=>parseSave(JSON.stringify(createSave(l)),baseStory).life;
function run(seed:number,mode:'skip'|'read'|'drop'|'both'){
  let l=createLife(baseStory,seed);
  for(let i=0;i<200;i++){
    if(mode!=='skip'&&newReadingAllowed(l)&&l.schedule!.reading!.opened.home_review===undefined){
      l=read(l);
      const item=l.mind.instance.context.items.find(x=>x.sourceId==='home_review')!;
      assert.equal(item.text,post.nearby);
      assert.equal(item.meaning!.clauses[0].gist,post.gist);
      if(mode==='drop')l=step(baseStory,l,{type:'cognition',command:{type:'drop',itemId:item.id}});
      if(mode==='both')l=read(l,'sixth_street');
    }
    if((mode==='read'||mode==='drop')&&l.mind.instance.nodeId==='home_order')return l;
    const c=nextCommand(l,mode==='both'&&seed===92?{...route,line:'skip'}:route);
    if(!c)return l;
    l=step(baseStory,l,c);
  }
  throw new Error('journey did not end');
}

test('the home order needs one reading, not its retained text, and never replaces a due appointment',()=>{
  assert(!run(1,'skip').schedule!.seen.includes('home_order'));
  const l=run(1,'drop');
  assert.equal(l.mind.instance.nodeId,'home_order');
  assert(!l.mind.instance.context.items.some(x=>x.sourceId==='home_review'));
  assert.equal(l.mind.instance.context.items.at(-1)?.text,event.gist);
  assert.deepEqual(l.schedule!.decisions.slice(-2).map(d=>d.selected),['application_appointment','home_order']);
  const original=structuredClone(readingEntries(l).find(e=>e.id==='home_review'));
  for(const [k,answer] of Object.entries(event.choices)){
    const result=pick(l,k);
    assert.deepEqual(result.state.resources,l.state.resources);
    assert.deepEqual(result.mind.instance.hidden,l.mind.instance.hidden);
    assert.deepEqual(result.schedule!.commitments,l.schedule!.commitments);
    assert.equal(result.mind.rngState,l.mind.rngState);
    const response=pending(result.mind)!;
    assert(!response.roll);
    assert.deepEqual(response.text,answer.result.map(line=>line.text));
    const html=orderResult(response.text);
    assert.equal(html.match(/<blockquote/g)?.length??0,k==='leave'?0:1);
    assert.equal(result.mind.instance.context.items.at(-1)?.text,answer.gist);
    assert.deepEqual(reload(result),result);
    assert.throws(()=>pick(result,k));
    const closed=next(result);
    assert.deepEqual(closed.schedule!.reading!.closed,['home_order']);
    assert.equal(closed.schedule!.reading!.reserved,0);
    assert.deepEqual(readingEntries(closed).find(e=>e.id==='home_review'),original);
  }
});

test('full order chat permits leaving and resumes after actual compression without mixing outcomes',()=>{
  let l=run(1,'read');
  for(const entry of readingEntries(l)){
    if(weight(l.mind)>=100)break;
    if(!l.mind.instance.context.items.some(x=>x.sourceId===entry.id))l=read(l,entry.id);
  }
  assert(weight(l.mind)>=100);
  assert.throws(()=>pick(l,'rule'));
  assert(next(pick(l,'leave')).schedule!.reading!.closed.includes('home_order'));
  const resumed=next(step(baseStory,l,{type:'cognition',command:{type:'compress',investment:0}}));
  assert.equal(resumed.mind.instance.nodeId,'home_order');
  assert.equal(resumed.schedule!.reading!.shown,1);
  const old=getLocale();
  try{
    for(const [k,answer] of Object.entries(event.choices)){
      const closed=next(pick(resumed,k));
      assert.deepEqual(reload(closed),closed);
      const note=closed.mind.instance.context.items.find(i=>i.id==='home_order_'+k)!;
      assert.equal(note.meaning!.clauses[0].abstract,answer.abstract);
      setLocale('en');
      assert.doesNotMatch(memoryText(note.text,note.meaning),/[一-龥]/);
    }
  }finally{setLocale(old)}
});
test('home order and sixth question share the two entrance budget in either order',()=>{
  for(const seed of [43,92]){
    const l=run(seed,'both');
    const r=l.schedule!.reading!;
    assert.equal(r.entrances,2);assert.equal(r.shown,2);
    assert.deepEqual(r.closed,seed===43?['sixth_question','home_order']:['home_order','sixth_question']);
    assert.deepEqual(reload(l),l);
  }
});
