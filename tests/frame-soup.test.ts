import test from 'node:test';
import assert from 'node:assert/strict';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {createSave,parseSave} from '../src/life/saves';
import {soupAvailable,reportAvailable,safeToRespond,soupBlock} from '../src/life/scheduler/integration';
import {contentFor} from '../src/life/content';
import {weight,pending,currentNode} from '../src/cognition/engine';
import {hasTranslation} from '../src/i18n';
import {soupCards,soupGroups,validateCard,type SoupCard} from '../src/life/frame-soup/content';
import type {Life,LifeCommand} from '../src/life/types';

const act=(life:Life,cmd:LifeCommand)=>step(baseStory,life,cmd);
function reach(){
  let l=createLife(baseStory,43);
  for(let i=0;i<300;i++){
    if(soupAvailable(l,'boot'))return l;
    const c=nextCommand(l,{visitor:false,war:false});assert(c);l=act(l,c);
  }
  throw Error('No public table');
}
const first=reach();
const open=(l:Life,card:SoupCard)=>act(l,{type:'open-soup',card});
const pick=(l:Life,key:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId:l.mind.instance.nodeId+'_'+key,investment:0}});
const advance=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const play=(l:Life,key:string)=>advance(pick(l,key));
function options(l:Life){return currentNode(contentFor(l.contentVersion),l.mind).choices;}
const replay=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
function restored(l:Life,before:Life){
  assert.deepEqual(l.schedule,before.schedule);assert.deepEqual(l.state,before.state);
  assert.equal(l.mind.instance.turn,before.mind.instance.turn);
  assert.equal(l.mind.rngState,before.mind.rngState);
  assert.deepEqual(l.mind.instance.resources,before.mind.instance.resources);
  assert.equal(l.mind.instance.nodeId,before.mind.instance.nodeId);replay(l);
}
for(const card of ['boot','orders','zero','full'] as const)test(card+': both questions, answer sources, one revision and explicit exit',()=>{
  const start=open(first,card);assert.throws(()=>open(start,card));
  const data=soupCards[card];
  assert.equal(weight(start.mind),weight(first.mind)+1);
  for(const order of [[0,1],[1,0]]){
    let l=start;
    for(const q of order){
      const result=pick(l,'q'+q);assert.equal(pending(result.mind)?.text[0],data.questions[q][1]);
      l=advance(result);assert(!options(l).some(c=>c.id.endsWith('_q'+q)));
    }
    assert.equal(weight(l.mind),weight(start.mind)+2);
    l=play(l,'leave');assert(l.mind.world.flags['soup_'+card+'_left']);assert.throws(()=>open(l,card));restored(l,first);
    assert(!JSON.stringify(l.mind.instance.context).includes(data.answer));
  }
  const g=play(start,'guess');
  for(const [i,label] of data.guesses.entries()){
    const chosen=options(g).find(c=>c.text===label)!;
    const key=chosen.id.slice(g.mind.instance.nodeId.length+1);
    const result=pick(g,key);replay(result);
    const correct={boot:0,orders:1,zero:1,full:2}[card];
    assert.equal(key,i===correct?'solved':'try'+i);
    if(key==='solved'){
      assert.deepEqual(pending(result.mind)?.text,['第一回就猜中了。',data.answer]);
      restored(play(advance(result),'finish'),first);continue;
    }
    const [reply,gist]=data.wrong[i<correct?i:i-1];
    assert.equal(pending(result.mind)?.text[0],reply);
    assert.equal(result.mind.instance.context.items.at(-1)!.text,gist);
    assert(!JSON.stringify(result.mind.instance.context).includes(data.answer));
    const retry=play(advance(result),'guess');const revised=pick(retry,'revised');
    assert.deepEqual(pending(revised.mind)?.text,['改过的解释对上了。',data.answer]);
    restored(play(advance(revised),'talk0'),first);
    const failed=play(retry,'try'+i);assert.equal(options(failed).length,2);
    restored(play(failed,'leave'),first);
    assert.equal(pending(pick(failed,'heard').mind)?.text[0],'你请主持人揭底。');
  }
  const listened=play(play(start,'heard'),'talk1');restored(listened,first);
  assert(listened.mind.world.flags['soup_'+card+'_done']);assert(!soupAvailable(listened,card));
  assert(soupAvailable(listened,card==='boot'?'orders':'boot'));
});
test('table honors pending replies, capacity and reading reservations; dropping an answer cannot restore it',()=>{
  const start=open(first,'boot');const pendingQuestion=pick(start,'q0');assert.throws(()=>open(pendingQuestion,'orders'));
  const asked=advance(pendingQuestion),note=asked.mind.instance.context.items.at(-1)!;
  const lost=act(asked,{type:'cognition',command:{type:'drop',itemId:note.id}});
  const back=play(play(lost,'guess'),'back');
  assert(!back.mind.instance.context.items.some(i=>i.meaning?.clauses.some(c=>c.facet==='soup_boot_q0')));
  assert(!options(back).some(c=>c.id.endsWith('_q0')));
  // Synthetic boundary: fill the last slot and introduce an unrelated due message separately.
  const full=structuredClone(back);full.mind.instance.context.capacity=weight(full.mind);
  assert.throws(()=>pick(full,'guess'));assert(!play(full,'leave').schedule!.active);
  const due=structuredClone(first);due.schedule!.commitments.push({id:'already_due',role:'branch',title:'test',afterHours:0,afterScenes:0,mode:'choice',channels:['mail'],sequence:0,createdHour:0,dueHour:0,dueScene:0,deferredHours:0,status:'pending'});
  assert(!soupAvailable(due,'orders'));assert.throws(()=>open(due,'orders'));
  const reserved=structuredClone(first);reserved.schedule!.reading!.active={id:'share_housemates',status:'accepted'};reserved.schedule!.reading!.reserved=2;
  assert.deepEqual(play(open(reserved,'boot'),'leave').schedule,reserved.schedule);
});
test('all cards keep each screen within five choices and all player-facing content bilingual',()=>{
  for(const n of contentFor('0.18.0').nodes.filter(n=>n.id.startsWith('soup_'))){
    assert(n.choices.length<=5);
    for(const s of [n.title,...n.text,...n.choices.flatMap(c=>[c.text,c.hint,...c.outcome!.text,...(c.outcome!.inject??[]).map(i=>i.text)])])assert(hasTranslation(s),s);
  }
});

test('a real pending night-report reply survives the table, and an on-table compression never reprints a lost hint',()=>{
  let l=first;
  while(!reportAvailable(l))l=act(l,nextCommand(l,{visitor:false,war:false})!);
  l=act(l,{type:'open-report'});l=advance(act(l,{type:'cognition',command:{type:'choose',choiceId:'report_ask',investment:0}}));
  const queued=l.schedule!.commitments.find(p=>p.id==='report_reader')!;assert.equal(queued.status,'pending');
  let table=play(open(l,'orders'),'q1');
  table=advance(act(table,{type:'cognition',command:{type:'compress',investment:0}}));
  const afterCompress=table.mind.instance.context.items;
  assert(!afterCompress.some(i=>i.id==='soup_orders_q1'));
  table=play(play(table,'guess'),'back');
  assert.deepEqual(table.mind.instance.context.items,afterCompress);
  assert(!options(table).some(c=>c.id.endsWith('_q1')));
  const ended=play(table,'leave');assert.deepEqual(ended.schedule,l.schedule);replay(ended);
});
test('the table returns to the outer mainline after the three-day interlude',()=>{
  let l=first;
  while(l.interlude!=='complete'||!soupAvailable(l,'orders'))l=act(l,nextCommand(l,{visitor:false,war:false})!);
  const ended=play(open(l,'orders'),'leave');restored(ended,l);
});

test('puzzle blocker reports the active scene before capacity and the precise cost of a due response',()=>{
  const l=structuredClone(first),cap=l.mind.instance.context.capacity,load=weight(l.mind);
  l.mind.instance.context.capacity=load;
  assert.deepEqual(soupBlock(l,'boot'),{key:'capacity',releaseNeeded:1});
  const s=l.schedule!;
  const promise={id:'due-test',role:'branch' as const,title:'test',afterHours:0,afterScenes:0,mode:'choice' as const,
    channels:[s.channel],sequence:0,createdHour:0,dueHour:s.hour+1,dueScene:0,deferredHours:0,status:'pending' as const,entryWeight:4};
  s.commitments.push(promise);
  assert.equal(soupBlock(l,'boot')?.key,'capacity');
  promise.dueHour=s.hour;
  assert.deepEqual(soupBlock(l,'boot'),{key:'due_capacity',releaseNeeded:4});
  assert(!safeToRespond(l));
  l.mind.instance.context.capacity+=4;
  assert.deepEqual(soupBlock(l,'boot'),{key:'due'});assert(safeToRespond(l));
  const node='painter_revisit';
  const noteWeight=contentFor(l.contentVersion).nodes.find(n=>n.id===node)!.inject!.reduce((sum,i)=>sum+i.weight,0);
  Object.assign(promise,{readingThread:'bounded',entryWeight:0,eventId:node});
  l.mind.instance.context.capacity=load+noteWeight;
  assert.deepEqual(soupBlock(l,'boot'),{key:'due_capacity',releaseNeeded:1});
  assert(!safeToRespond(l));l.mind.instance.context.capacity++;
  assert(safeToRespond(l));
  l.mind.instance.context.capacity=cap;s.commitments.pop();
  const active=open(l,'boot');
  assert.equal(soupBlock(active,'boot')?.key,'in_progress');
  assert.equal(soupBlock(active,'orders')?.key,'scene');
  assert.equal(soupBlock(pick(active,'q0'),'orders')?.key,'result');
  assert.equal(soupBlock(play(active,'leave'),'boot')?.key,'finished');
});

test('table groups cover the registry once, invalid correction maps and unknown commands fail closed',()=>{
  assert.deepEqual(soupGroups.flatMap(g=>[...g.cards]),Object.keys(soupCards));
  const card=soupCards.full;
  for(const wrongIndexByGuess of [[0,0,null],[0,null,1],[0,1,2],[null,1]])
    assert.throws(()=>validateCard({...card,wrongIndexByGuess}));
  assert.throws(()=>validateCard({...card,guesses:card.guesses.slice(1)}));
  assert.throws(()=>validateCard({...card,wrong:card.wrong.slice(1)}));
  const bad=createSave(open(first,'zero'));
  Object.assign(bad.life.commands.at(-1)!,{card:'missing'});
  assert.throws(()=>parseSave(JSON.stringify(bad),baseStory),/格式或字段/);
  Object.assign(bad.life.commands.at(-1)!,{card:'full'});
  assert.throws(()=>parseSave(JSON.stringify(bad),baseStory),/不一致/);
});

test('extra pair can start either way, no automatic next card and no answer after two misses and exit',()=>{
  for(const [a,b] of [['full','zero'],['zero','full']] as const){
    const wrong=play(play(open(first,a),'guess'),'try0');
    const last=play(play(wrong,'guess'),a==='full'?'try1':'try2');
    const left=play(last,'leave');
    restored(left,first);
    assert(!JSON.stringify(left.mind.instance.context).includes(soupCards[a].answer));
    assert(!left.mind.world.flags['soup_'+b+'_opened']);
    assert(!soupAvailable(left,a));assert(soupAvailable(left,b));
    const other=play(play(open(left,b),'heard'),'finish');
    restored(other,first);
    assert(!soupAvailable(other,a)&&!soupAvailable(other,b));
    assert(soupAvailable(other,'boot')&&soupAvailable(other,'orders'));
    assert.deepEqual(Object.keys(other.mind.world.flags).filter(k=>!(k in first.mind.world.flags)).sort(),
      ['soup_'+a+'_opened','soup_'+a+'_left','soup_'+b+'_opened','soup_'+b+'_done'].sort());
  }
});
