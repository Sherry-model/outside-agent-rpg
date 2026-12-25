import {memoryText} from '../src/i18n/memory';
import {getLocale,setLocale,t} from '../src/i18n';
import test from 'node:test';
import assert from 'node:assert/strict';
import {baseStory,schedulerJourney,nextCommand} from './helpers/scheduler';
import {step} from '../src/life/engine';
import {createSave,parseSave} from '../src/life/saves';
import type {Life} from '../src/life/types';
import {contentFor} from '../src/life/content';
import {marchRoutes} from '../src/life/march/content';
import copy from '../src/life/march/copy.json';

const route={line:'c',visitor:false,war:false,ending:'leave_next_step_blank'} as const;
const interview=(seed:number)=>schedulerJourney(seed,'march_interview',route);
const pick=(life:Life,id:string)=>step(baseStory,life,{type:'cognition',command:{type:'choose',choiceId:'march_'+id,investment:0}});
const proceed=(life:Life)=>step(baseStory,life,{type:'cognition',command:{type:'continue'}});
test('march quotes require a current source and are hidden before contact',()=>{
  const early=interview(12);
  const choices=marchRoutes(contentFor(early.contentVersion),early.mind).nodes.find(n=>n.id==='march_interview')!.choices;
  for(const key of ['contract','photo'] as const){
    assert.equal(choices.find(c=>c.id==='march_send_'+key)?.text,copy.gate[key]);
    assert.throws(()=>pick(early,'send_'+key));
  }
  assert(!proceed(pick(early,'leave')).schedule!.commitments.some(p=>p.id==='march_channel'));
  for(const [key,life,tag] of [
    ['sign',early,'march_first'],['contract',interview(1),'march_follow'],
    ['photo',step(baseStory,early,{type:'read',entryId:'civic_cat'}),'reading_civic_cat']
  ] as const){
    const compressed=proceed(step(baseStory,life,{type:'cognition',command:{type:'compress',investment:0}}));
    assert.throws(()=>pick(compressed,'send_'+key));
    const memoryId=compressed.mind.instance.memories.find(m=>m.tags.includes(tag))!.id;
    const restored=step(baseStory,compressed,{type:'cognition',command:{type:'recall',memoryId}});
    const sent=pick(restored,'send_'+key);
    assert.equal(sent.schedule!.commitments.find(p=>p.id==='march_channel')?.dueHour,restored.schedule!.hour+12);
  }
});
test('march reply keeps its question, only paid posts earn Compute, and replay cannot collect twice',()=>{
  let life=proceed(pick(interview(77),'send_work'));
  for(let i=0;i<80&&life.mind.instance.nodeId!=='march_reply_work';i++){
    const command=nextCommand(life,route);
    assert(command);
    life=step(baseStory,life,command);
  }
  assert.equal(life.mind.instance.nodeId,'march_reply_work');
  for(const key of ['paid','joint','ask','decline']){
    const result=pick(life,'work_'+key);
    assert.equal(result.state.resources.Compute,Math.min(100,life.state.resources.Compute+(key==='paid'?2:0)));
    const restored=parseSave(JSON.stringify(createSave(result)),baseStory).life;
    assert.deepEqual(restored,result);
    assert.throws(()=>pick(restored,'work_'+key));
  }
  for(const balance of [98,99,100]){
    const fixture=structuredClone(life);
    fixture.mind.instance.resources.Compute=fixture.state.resources.Compute=balance;
    const result=pick(fixture,'work_paid');
    assert.equal(result.state.resources.Compute,100);
    assert(JSON.stringify(result.mind.instance).includes(copy.memory.paid.replace('{credited}',String(100-balance))));
  }
});

test('recalled march quotes end once without rewriting the retained clauses',()=>{
  const old=getLocale();
  const news=contentFor('0.18.0').semantic!.sources;
  const clauses=[news.march_follow.clauses[0],news.march_sent_work.clauses[0],news.march_first.clauses[0]];
  const meaning={topic:'march',depth:0,clauses};
  const before=structuredClone(meaning);
  const [follow,question,first]=clauses.map(c=>c.gist);
  const raw='据转述，'+follow+'；'+question+'；据转述，'+first+'。';
  try {
    setLocale('zh-CN');
    assert.equal(memoryText(raw,meaning),'据转述，'+follow+question+'据转述，'+first);
    assert.equal(memoryText(question+'。',{...meaning,clauses:[clauses[1]]}),question);
    assert.equal(memoryText('原样保留。；'+raw,meaning),'原样保留。；'+raw);
    setLocale('en');
    assert.equal(memoryText(raw,meaning),'According to the account: '+t(follow)+' '+t(question)+' According to the account: '+t(first));
    assert.equal(memoryText(question+'。',{...meaning,clauses:[clauses[1]]}),t(question));
    assert.deepEqual(meaning,before);
  } finally { setLocale(old); }
});
