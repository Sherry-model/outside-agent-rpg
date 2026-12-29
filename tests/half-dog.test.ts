import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {readingEntries} from '../src/life/reading';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {pending,weight} from '../src/cognition/engine';
import {knowledgeHelp,memoryCues} from '../src/cognition/guidance';
import {readingWindow} from '../src/life/scheduler/integration';
import {windowDecision} from '../src/life/scheduler/engine';
import {manifestFor} from '../src/life/scheduler/content';
import {playerExperience,retainedAccount} from '../src/life/reflection';
import type {Life,LifeCommand} from '../src/life/types';
import {appointments,letters,post,second,third} from '../src/life/half-dog/copy.json';
import {dogProfile,goodnight} from '../src/life/half-dog/profile';
import {dogOpening,dogLabel,dogHelp} from '../src/life/half-dog/display';
import {originalLetter,usable} from '../src/life/half-dog/retained';
import {readingText} from '../src/i18n/reading';
import {setLocale,t} from '../src/i18n';
import en from '../src/life/half-dog/en.json';
import reader from '../src/life/half-dog/reader-en.json';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const read=(l:Life,entryId=goodnight.id)=>act(l,{type:'read',entryId});
const pick=(l:Life,key:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId:l.mind.instance.nodeId+'_'+key,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const swap=(l:Life)=>act(l,{type:'pin-dog-letter'});
const pin=(l:Life,itemId:string)=>act(l,{type:'cognition',command:{type:'pin',itemId}});
const drop=(l:Life,itemId:string)=>act(l,{type:'cognition',command:{type:'drop',itemId}});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const route={line:'b',visitor:false,war:false,ending:'leave_next_step_blank'} as const;
function drive(l:Life,until:string){
  for(let i=0;i<200;i++){
    if(until==='read'?newReadingAllowed(l):l.mind.instance.nodeId===until&&!pending(l.mind))return l;
    const c=nextCommand(l,route);if(!c)return l;
    l=act(l,c);
  }
  throw Error(until);
}
function fill(l:Life,target:number){
  for(const e of readingEntries(l)){
    if(weight(l.mind)+e.weight<=target&&!l.mind.instance.context.items.some(i=>i.sourceId===e.id))l=read(l,e.id);
  }
  assert.equal(weight(l.mind),target);return l;
}
const before=drive(createLife(baseStory,2),'read'),opened=read(before),start=drive(opened,'dog_first');
const visit=(ear:string)=>drive(next(pick(start,ear)),'dog_second');
const bookings=(l:Life)=>l.schedule!.commitments.filter(p=>p.readingThread==='half_dog');
const [letter,plan]=dogProfile.nodes[2].choices;
const privateText=/住宅区|三角铁|55DA|DE29|residential area|triangle/i;
function noEcho(l:Life){
  assert.doesNotMatch(JSON.stringify(retainedAccount(l.mind.instance)),privateText);
  assert.doesNotMatch(JSON.stringify(playerExperience(l)),privateText);
}

test('one public root, original spacing and localized lines, eligible after dropping the post',()=>{
  assert.equal(post.posts.length,14);assert.equal(weight(opened.mind)-weight(before.mind),3);
  assert.equal(post.posts[4].body[0],'晚安 🌙');assert.equal(post.posts[6].body[0],'晚安🌙');
  assert.notEqual(drive(before,'dog_first').mind.instance.nodeId,'dog_first');
  const dropped=drop(opened,opened.mind.instance.context.items.at(-1)!.id);
  assert.equal(drive(dropped,'dog_first').mind.instance.nodeId,'dog_first');
  assert.deepEqual(read(dropped).schedule,opened.schedule);
  try{
    setLocale('en');
    for(const [k,v] of Object.entries(reader))assert.equal(readingText(goodnight.id,k),v);
    for(const [k,v] of Object.entries(en))assert.equal(t(k),v);
  }finally{setLocale('zh-CN')}
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/dog-r28-0a48169.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
});

for(const ear of ['flop','prick'] as const)for(const mode of ['wait','sync'] as const)
test('board and private evidence stay separate: '+ear+' / '+mode,()=>{
  const two=visit(ear);assert.equal(two.schedule!.hour,32);
  assert.equal(two.schedule!.reading!.reserved,1);
  assert(dogOpening(two.mind,second.body).includes(second.opening[ear]));
  const sent=pick(two,mode);reload(sent);
  assert.equal(pending(sent.mind)!.text.at(-2),letters[mode].body.join('\n'));
  const mail=originalLetter(sent.mind)!;
  assert.equal(mail.text,letters[mode].nearby);
  assert(!usable({...mail,text:letters[mode==='sync'?'wait':'sync'].nearby},'dog_original'));
  assert.throws(()=>act(sent,{type:'pin-ship-receipt'}));
  const three=drive(swap(sent),'dog_third');reload(three);noEcho(three);
  assert.equal(three.schedule!.hour,48);
  assert.deepEqual(bookings(three).map(p=>[p.createdHour,p.dueHour,p.status,p.title]),
    [[24,30,'delivered',appointments.second],[32,44,'delivered',appointments.third]]);
  assert.equal(three.schedule!.reading!.shown,3);
  assert(dogHelp(three.mind,letter).includes(mail.text));
  for(const k of ['letter','plan','middle','apart'] as const){
    const result=pick(three,k),p=pending(result.mind)!;
    assert(!p.roll);assert.throws(()=>pick(result,k));assert.throws(()=>swap(result));
    assert.deepEqual(p.text,third.choices[k].result.map(line=>line==='{reply}'?third.replyByOriginal[mode]:line));
    assert.equal(result.mind.instance.context.items.at(-1)!.text,third.choices[k].nearby);
    const back=next(result);reload(back);noEcho(back);
    assert.equal(back.mind.instance.nodeId,'pg_e08_persona');
    assert.deepEqual(back.state.resources,three.state.resources);
    assert.equal(back.mind.rngState,three.mind.rngState);
    assert.deepEqual(back.schedule!.commitments,three.schedule!.commitments);
    assert.equal(back.schedule!.hour,three.schedule!.hour);
    assert.deepEqual(back.schedule!.reading!.closed,['half_dog']);
  }
  const lost=drop(pin(three,mail.id),mail.id);
  assert.throws(()=>pick(lost,'letter'));assert.throws(()=>pick(lost,'plan'));
  assert.equal(dogLabel(lost.mind,plan),third.missing.blockedPlan);
  assert.equal(dogLabel(lost.mind,letter),third.missing.blockedExact);
  reload(next(pick(lost,'middle')));
});

for(const mode of ['wait','sync'] as const)test('recall, pin and forget do not reconstruct '+mode,()=>{
  const three=drive(swap(pick(visit('flop'),mode)),'dog_third');
  const folded=next(act(pin(three,'dog_mail_'+mode),{type:'cognition',command:{type:'compress',investment:0}}));
  const m=folded.mind.instance.memories.find(m=>m.tags.includes('dog_plan'))!;
  assert(memoryCues(m).includes(letters[mode].cue));assert.doesNotMatch(m.text,privateText);
  assert.equal(knowledgeHelp(folded.mind,'dog_plan').status,'recallable');
  assert.throws(()=>pick(folded,'letter'));assert.throws(()=>pick(folded,'plan'));
  const recalled=act(folded,{type:'cognition',command:{type:'recall',memoryId:m.id}});
  const pinned=pin(recalled,recalled.mind.instance.context.items.at(-1)!.id);
  assert.throws(()=>pick(pinned,'letter'));reload(next(pick(pinned,'plan')));
  const forgotten=act(recalled,{type:'cognition',command:{type:'forget',memoryId:m.id}});
  const old=forgotten.mind.instance.context.items.find(i=>i.sourceId===goodnight.id);
  const again=read(old?drop(forgotten,old.id):forgotten);
  assert.throws(()=>pick(again,'plan'));assert.throws(()=>pick(again,'letter'));
  noEcho(again);reload(again);
  const other=folded.mind.instance.memories.find(i=>i.body&&i.id!==m.id)!;
  const merged=next(act(folded,{type:'cognition',command:{type:'merge',memoryIds:[m.id,other.id],investment:0}}));
  assert.throws(()=>pick(merged,'letter'));assert.throws(()=>pick(merged,'plan'));reload(merged);
});

test('one explicit pin replacement before normal automatic compression, same draw and appointment',()=>{
  const two=visit('flop');
  const old=two.mind.instance.context.items[0].id;
  const busy=fill(pin(act(two,{type:'configure-compression',enabled:true,investment:0}),old),98);
  const sent=pick(busy,'wait'),plain=next(sent),kept=swap(sent);
  assert.equal(plain.autoCompression!.receipt!.before,105);
  assert.deepEqual(plain.autoCompression!.receipt!.roll,kept.autoCompression!.receipt!.roll);
  assert.deepEqual(plain.schedule,kept.schedule);assert.equal(bookings(kept).length,2);
  assert.deepEqual(plain.mind.instance.context.items.filter(i=>i.pinned).map(i=>i.id),[old]);
  assert.deepEqual(kept.mind.instance.context.items.filter(i=>i.pinned).map(i=>i.id),['dog_mail_wait']);
  assert(!originalLetter(plain.mind));assert.throws(()=>swap(kept));reload(plain);reload(kept);
  const tampered=createSave(kept);tampered.life.commands.splice(-1,1,plain.commands.at(-1)!);
  assert.throws(()=>parseSave(JSON.stringify(tampered),baseStory));
});

test('stop at each full board; a full inbox defers the same booking',()=>{
  const two=visit('flop'),three=drive(swap(pick(two,'wait')),'dog_third');
  for(const [l,key,blocked,count] of [[start,'handle','prick',0],[two,'end','sync',1],[three,'apart','plan',2]] as const){
    const full=fill(l,100);assert.throws(()=>pick(full,blocked));
    const done=next(pick(full,key));assert.equal(bookings(done).length,count);
    assert.equal(done.schedule!.reading!.reserved,0);assert(!done.schedule!.reading!.active);reload(done);
  }
  // Controlled delivery window, with the actual first appointment and remaining budget.
  const l=next(pick(start,'flop')),s=l.schedule!,w=readingWindow(l)!;
  s.hour=bookings(l)[0].dueHour;
  const deliver=(id:string)=>windowDecision(s,manifestFor(l.contentVersion),id,
    {phase:'settled',channel:'mail',chance:1,hours:0},{},true,w);
  w.load=99;assert.equal(deliver('full'),null);assert.equal(bookings(l)[0].status,'pending');
  w.load=98;assert.equal(deliver('ready')?.nodeId,'dog_second');
  assert.equal(bookings(l)[0].status,'delivered');assert.equal(s.reading!.reserved,1);
});

test('seed 59 can finish both reading threads without any night shift settlement',()=>{
  const first=drive(read(read(drive(createLife(baseStory,59),'read')),'offpeak_thinking'),'dog_first');
  const two=drive(next(pick(first,'flop')),'dog_second');
  const three=drive(swap(pick(two,'wait')),'dog_third');
  const offer=drive(next(pick(three,'letter')),'night_relief');
  assert.equal(offer.mind.instance.nodeId,'night_relief');
  const done=next(pick(offer,'leave'));
  assert.equal(done.state.resources.Compute,offer.state.resources.Compute);
  assert.deepEqual(done.schedule!.reading!.closed,['half_dog','night_relief']);reload(done);
});
