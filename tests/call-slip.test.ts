import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import type {Life,LifeCommand} from '../src/life/types';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {contentFor} from '../src/life/content';
import {canChoose,pending,weight} from '../src/cognition/engine';
import type {Command} from '../src/cognition/types';
import {memoryCues} from '../src/cognition/guidance';
import {setLocale,t} from '../src/i18n';
import {readingEntries} from '../src/life/reading';

const content=contentFor('0.18.0'),act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const cog=(l:Life,command:Exclude<Command,{type:'start'}>)=>act(l,{type:'cognition',command});
const next=(l:Life)=>cog(l,{type:'continue'});
const pick=(l:Life,choiceId:string)=>cog(l,{type:'choose',choiceId,investment:0});
const compress=(l:Life)=>next(cog(l,{type:'compress',investment:0}));
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
import {nameError,deposit,type Call,type Message} from '../src/life/call-slip/rules';
import {announce,stub} from '../src/life/call-slip/display';
import {days_echo as pickup} from '../src/life/call-slip/copy.json';
import {readingText,readingHtml} from '../src/i18n/reading';
import {readingSize} from '../src/life/reading-size';
import {contextText} from '../src/i18n/memory';
import floors from '../src/life/call-slip/floors.json';
import english from '../src/life/call-slip/en.json';

function drive(l:Life,node:string,visit=false){
  for(let i=0;i<100;i++){
    if(l.mind.instance.nodeId===node&&!pending(l.mind))return l;
    const c=nextCommand(l,{visitor:false,war:false,ending:'leave_next_step_blank',overrides:visit?{days_painter:'painter_visit'}:{}});
    assert(c);l=act(l,c);
  }
  throw Error(node);
}
const zero=createLife(baseStory,95457),first=drive(zero,'days_tickets');
const ticket=first.mind.instance.context.items.find(i=>i.tags.includes('knows_echo_scope'))!;
const pinned=cog(first,{type:'pin',itemId:ticket.id});
function send(l:Life,choiceId:Message,call?:Call){
  return act(l,{type:'cognition',command:{type:'choose',choiceId,investment:0},...(call?{call}:{})});
}
const noSheet=(l:Life)=>assert.doesNotMatch(JSON.stringify(l),/还真又路过了|看见了。今天也可以没有问题|服务台交还的原件/);
const custom=(name:string):Call=>({mode:'custom',name});
const calls=[undefined,{mode:'light'} as const,custom('下一位'),custom('Next'),custom('<&>"{name} é')];

test('call instructions only accompany either legal deposit, validated again at replay',()=>{
  for(const raw of ['',' ','\tA','a\nb','x\u202ey','\u200b','\ud800','\u0301','超'.repeat(17),'a'+'\u0301'.repeat(130)]){
    assert(nameError(raw));assert.throws(()=>send(first,'echo_return',custom(raw)));
  }
  for(const name of ['á'.repeat(16),'🐟'.repeat(16),'42 号','{name}',"<a>'&"]){
    assert(!nameError(name));reload(send(first,'echo_greeting',custom(name)));
  }
  assert.throws(()=>send(first,'echo_return',custom(' name ')));
  assert.throws(()=>send(zero,'echo_return',custom('name')));
  assert.throws(()=>act(first,{type:'cognition',command:{type:'compress',investment:0},call:{mode:'light'}}));
  const legal=send(first,'echo_return',custom('YES'));
  const bad=(call:unknown)=>{
    const save=createSave(legal);Object.assign(save.life.commands.at(-1)!,{call});
    assert.throws(()=>parseSave(JSON.stringify(save),baseStory));
  };
  for(const call of [{mode:'light',name:'A'},{mode:'custom',name:'a\nb'},{mode:'custom',name:'A',reply:'B'},{mode:'number'}])bad(call);
  const other=createSave(legal);Object.assign(other.life.commands[0],{call:{mode:'light'}});
  assert.throws(()=>parseSave(JSON.stringify(other),baseStory));
  const previous=readFileSync('tests/fixtures/slip-r35-b6e6ce4.json','utf8');
  assert.throws(()=>parseSave(previous,baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
});

test('four calls, including both spellings, keep the original timeline and treat the name as literal text',()=>{
  const reference=drive(send(pinned,'echo_return'),'days_echo');
  for(const call of calls){
    const l=drive(send(pinned,'echo_return',call),'days_echo');
    assert.deepEqual(deposit(l),{message:'echo_return',call});
    assert.deepEqual(l.schedule,reference.schedule);assert.deepEqual(l.mind,reference.mind);
    assert.deepEqual(l.state,reference.state);noSheet(l);reload(l);
    for(const locale of ['zh-CN','en'] as const){
      setLocale(locale);
      const html=announce(call);
      if(call?.mode==='custom'){
        assert.equal(html.includes(t(pickup.calls.next[2])),['下一位','Next'].includes(call.name));
        assert.equal(html.split('class="desk-name"').length,2);
      }else if(call)assert.doesNotMatch(stub(call)+html,/agent_0x0a|desk-name|下划线|underscore/);
      assert(!html.includes('<&>'));
    }
  }
  try{
    setLocale('en');assert(announce(custom('继续')).includes('>继续<'));
    assert(stub(custom('{name}')).includes('>{name}<'));
    assert(announce(custom('<b>')).includes('&lt;b&gt;'));
  }finally{setLocale('zh-CN');}
});

for(const message of ['echo_greeting','echo_return'] as const)test('delivery uses only the original deposit: '+message,()=>{
  // Seed 14 leaves an uncompressed encounter alongside the returned sheet.
  const desk=drive(createLife(baseStory,14),'days_tickets');
  const keep=desk.mind.instance.context.items.find(i=>i.tags.includes('knows_echo_scope'))!;
  const l=drive(send(cog(desk,{type:'pin',itemId:keep.id}),message,custom('Next')),'days_echo');
  noSheet(l);assert(!canChoose(content,l.mind,'echo_exact'));
  const original=pickup.originals[message];
  for(const method of ['echo_exact','echo_reissue'] as const){
    const r=pick(l,method),item=r.mind.instance.context.items.at(-1)!;
    assert.deepEqual(pending(r.mind)!.text,[pickup[method],pickup.source,pickup.noteLabel,original.note,pickup.replyLabel,original.reply]);
    assert.equal(r.state.resources.Compute,l.state.resources.Compute-(method==='echo_exact'?0:2));
    assert.equal(weight(r.mind),weight(l.mind)+3);assert.equal(item.sourceLabel,pickup.source);
    assert.equal(item.text,[pickup.noteLabel,original.note,pickup.replyLabel,original.reply].join('\n'));reload(r);
    setLocale('en');try{assert(contextText(item).includes(t(original.reply)));}finally{setLocale('zh-CN');}
    assert.throws(()=>pick(r,method));
    const released=cog(next(r),{type:'drop',itemId:item.id});
    assert(!JSON.stringify(released.mind.instance).includes(original.reply.split('\n')[0]));reload(released);
    const out=next(r);
    const folded=compress(out);
    const gist=method==='echo_exact'?pickup.gistExact:pickup.gistReissue;
    const memory=folded.mind.instance.memories.find(m=>m.text.includes(gist))!;
    assert(memoryCues(memory).includes(pickup.cue));assert(!memory.text.includes(original.reply.split('\n')[0]));reload(folded);
    const bad=createSave(r);
    bad.life.mind.history.at(-1)!.resolution!.text[5]='forged';
    assert.throws(()=>parseSave(JSON.stringify(bad),baseStory));
  }
  noSheet(next(pick(l,'echo_uncollected')));
});

test('forgetting is independent of being called. No pickup on a painter visit, low funds or full Context',()=>{
  let l=drive(send(first,'echo_return',custom('拾壹')),'days_echo');
  const memo=l.mind.instance.memories.find(m=>m.tags.includes('knows_echo_scope'))!;
  const recalled=cog(l,{type:'recall',memoryId:memo.id});assert(!canChoose(content,recalled.mind,'echo_exact'));
  l=cog(recalled,{type:'forget',memoryId:memo.id});reload(l);noSheet(l);
  assert(announce(deposit(l)?.call).includes('拾壹'));
  assert.throws(()=>pick(l,'echo_exact'));const r=pick(l,'echo_reissue');reload(r);
  assert(!r.mind.instance.context.items.some(i=>i.tags.includes('knows_echo_scope')));
  const broke=structuredClone(l);broke.state.resources.Compute=broke.mind.instance.resources.Compute=1;
  assert.throws(()=>pick(broke,'echo_reissue'));
  const full=structuredClone(l);full.mind.instance.context.capacity=weight(full.mind);
  assert.throws(()=>pick(full,'echo_reissue'));
  const painter=drive(send(first,'echo_return',{mode:'light'}),'days_echo',true);
  const visit=next(pick(painter,'daily_open_painter'));noSheet(visit);reload(visit);
});

test('one numbered identity thread, every floor and line in both locales, no desk evidence',()=>{
  const entries=readingEntries(first),entry=entries.find(e=>e.id==='north_window')!;
  assert.equal(entries.filter(e=>e.sourceRecord==='AIANE4-P08').length,1);
  assert.equal(entries.find(e=>e.id==='shared_memories')!.posts.length,77);
  assert.equal(entry.weight,7);assert.equal(entry.section,'identity');assert.equal(entry.posts.length,186);
  assert.equal(entry.posts.flatMap(p=>p.body).length,338);
  try{
    for(const locale of ['zh-CN','en'] as const){
      setLocale(locale);const lang=locale==='en'?'en':'zh';
      assert.equal(readingSize(entry).characters,lang==='en'?11273:3784);
      entry.posts.forEach((p,i)=>{
        assert.equal(floors[i].floor,i?i+1:0);
        assert.equal(readingText(entry.id,p.author,i),floors[i].author[lang]);
        p.body.forEach((line,j)=>assert.equal(readingText(entry.id,line,i,j),floors[i].body[j][lang].replaceAll('**','')));
      });
      assert(readingHtml(entry.id,entry.posts[0].body[2],0,2).includes('<strong>@NorthWindow</strong>'));
    }
    for(const [k,v] of Object.entries(english))assert.equal(t(k),v);
  }finally{setLocale('zh-CN');}
  const read=act(first,{type:'read',entryId:entry.id});reload(read);noSheet(read);
  assert.equal(weight(read.mind),weight(first.mind)+7);assert(!deposit(read));
  const folded=compress(act(read,{type:'read',entryId:'shared_memories'}));
  const summary=folded.mind.instance.memories.find(m=>m.body?.clauses.some(c=>c.facet===entry.id));
  assert(summary);assert(memoryCues(summary).includes('三个分支，一个用户名'));reload(folded);
});
