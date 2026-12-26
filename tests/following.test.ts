import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand,schedulerJourney} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {newsNotice} from '../src/life/painter-life/ui';
import {pending,weight} from '../src/cognition/engine';
import {setLocale,t} from '../src/i18n';
import {readingText} from '../src/i18n/reading';
import {event,news,post} from '../src/life/following/copy.json';
import en from '../src/life/following/en.json';
import reader from '../src/life/following/reader-en.json';
import type {Life} from '../src/life/types';

const route={visitor:false,war:false,ending:'leave_next_step_blank'};
const start=schedulerJourney(48,'follow_trial',route);
const pick=(l:Life,key:string)=>step(baseStory,l,{type:'cognition',command:{type:'choose',choiceId:'follow_trial_'+key,investment:0}});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);

test('a delivered bulletin qualifies a later public trial even after putting the bulletin down',()=>{
  assert.equal(start.schedule!.hour,32);
  assert.equal(start.schedule!.channel,'public');
  assert(!start.commands.some(c=>c.type==='read'));
  let l=createLife(baseStory,48);
  for(const c of start.commands.slice(0,20))l=step(baseStory,l,c);
  assert.equal(l.news?.at(-1)?.hour,6);
  assert.equal(l.news?.at(-1)?.id,'shell_copy');
  for(const line of news.body)assert(newsNotice(l).includes(line));
  assert.equal(l.mind.instance.context.items.at(-1)?.text,news.nearby);
  l=step(baseStory,l,{type:'cognition',command:{type:'drop',itemId:'shell_copy'}});
  assert.equal(newsNotice(l),'');
  for(let i=0;i<80&&l.mind.instance.nodeId!=='follow_trial';i++)l=step(baseStory,l,nextCommand(l,route)!);
  assert.equal(l.mind.instance.nodeId,'follow_trial');
  assert(!l.mind.instance.context.items.some(i=>i.sourceId==='shell_copy'));
  assert.equal(l.mind.instance.context.items.at(-1)?.text,event.nearby);
  reload(l);
});

test('trial results and observed memories are exclusive, with no new roll, payment or appointment',()=>{
  for(const [key,part] of Object.entries(event.choices)){
    const l=pick(start,key);
    assert.deepEqual(pending(l.mind)?.text,part.result);
    assert.equal(l.mind.rngState,start.mind.rngState);
    assert.deepEqual(l.state.resources,start.state.resources);
    assert.deepEqual(l.schedule,start.schedule);
    const item=l.mind.instance.context.items.at(-1)!;
    assert.equal(item.text,part.nearby);
    assert.equal(item.meaning!.clauses[0].gist,part.gist);
    assert.equal(item.meaning!.clauses[0].epistemic,'observed');
    for(const other of Object.values(event.choices))if(other!==part)assert(!JSON.stringify(l).includes(other.nearby));
    reload(l);
    const back=step(baseStory,l,{type:'cognition',command:{type:'continue'}});
    assert(!back.schedule!.active);
    const read=step(baseStory,back,{type:'read',entryId:'imitation_shell'});
    assert.equal(read.mind.instance.context.items.at(-1)?.text,post.nearby);
    assert(read.mind.instance.context.items.some(i=>i.text===part.nearby));
    reload(read);
  }
  const full=structuredClone(start);
  full.mind.instance.context.capacity=weight(full.mind);
  assert.throws(()=>pick(full,'serial'));
  assert.deepEqual(pending(pick(full,'leave').mind)?.text,event.choices.leave.result);
});

test('following copy keeps scoped bylines and refuses r18',()=>{
  try{
    setLocale('en');
    for(const [zh,v] of Object.entries(en))assert.equal(t(zh),v);
    for(const [zh,v] of Object.entries(reader))assert.equal(readingText('imitation_shell',zh),v);
  }finally{setLocale('zh-CN')}
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/follow-r18-3f42d5b.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
});
