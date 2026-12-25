import {choiceBlockers} from '../src/cognition/availability';
import {first_reply as notices} from '../src/i18n/polish-1219.json';
import {wording} from '../src/i18n/polish';
import {replyAdvance} from '../src/life/first-reply/presentation';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {reportAvailable,soupAvailable,hasTableNote,tableNoteBlock} from '../src/life/scheduler/integration';
import {afterSolution,tableFootnote,soupTable} from '../src/life/scheduler/ui';
import {parseSave,createSave,SaveError} from '../src/life/saves';
import {choiceHelp,MemoryGuide} from '../src/cognition/help-ui';
import {contentFor} from '../src/life/content';
import {pending,weight} from '../src/cognition/engine';
import {playerExperience,retainedAccount} from '../src/life/reflection';
import {type Life,type LifeCommand} from '../src/life/types';
import type {SoupCard} from '../src/life/frame-soup/content';
import copy from '../src/life/first-reply/copy.json';
import {contextText,memoryText} from '../src/i18n/memory';
import english from '../src/life/first-reply/en.json';
import {t,tr,setLocale} from '../src/i18n';
const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const pick=(l:Life,choiceId:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const play=(l:Life,id:string)=>next(pick(l,id));
const enter=(l:Life)=>act(l,{type:'open-first-reply'});
const card=(l:Life,key:SoupCard)=>act(l,{type:'open-soup',card:key});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
function reach(){
  let l=createLife(baseStory,43);
  while(!soupAvailable(l,'boot'))l=act(l,nextCommand(l,{visitor:false,war:false})!);
  return l;
}
const first=reach();
const ready=play(play(card(first,'zero'),'soup_zero_heard'),'soup_zero_chat_finish');
const invite=enter(ready),waiting=play(invite,'first_reply_accept');
const {reply}=copy.groups;
const parts=(l:Life)=>l.mind.instance.context.items.filter(n=>n.meaning?.topic==='first_reply').map(n=>n.meaning!.clauses[0].facet.slice('first_reply_'.length));

test('a table note requires a reveal and return, survives closing the last card and is optional',()=>{
  const post=act(first,{type:'read',entryId:'frame_soup_table'});
  assert.throws(()=>enter(post));assert(!soupTable(post).includes('data-first-reply'));
  for(const key of ['boot','orders','zero','full'] as const){
    const start=card(first,key),revealed=pick(start,'soup_'+key+'_heard');
    for(const l of [start,revealed,next(revealed),play(start,'soup_'+key+'_leave')]){
      assert(!hasTableNote(l));assert.throws(()=>enter(l));
    }
    const back=play(next(revealed),'soup_'+key+'_chat_finish');
    assert(hasTableNote(back));assert.equal(soupTable(back).split('data-first-reply').length,2);
    assert.deepEqual(parts(back),[]);
  }
  let l=play(card(first,'boot'),'soup_boot_leave');
  l=play(play(card(l,'orders'),'soup_orders_heard'),'soup_orders_chat_finish');
  for(const key of ['zero','full'] as const)l=play(card(l,key),'soup_'+key+'_leave');
  assert(hasTableNote(l));reload(enter(l));
});

for(const route of ['decline','withdraw','suspend','stay','exception'] as const)test('first reply: '+route,()=>{
  const paying=route==='stay'||route==='exception',receives=paying||route==='suspend';
  const before=route==='decline'?invite:waiting;
  assert.deepEqual(parts(before),route==='decline'?['invite']:['invite','accept','waiting']);
  assert.throws(()=>enter(before));assert.throws(()=>card(before,'full'));
  assert.equal(before.state.resources.Compute,ready.state.resources.Compute);
  const chosen=pick(before,'first_reply_'+route);reload(chosen);
  assert.equal(chosen.state.resources.Compute,ready.state.resources.Compute-Number(paying));
  assert(!JSON.stringify(chosen).includes(reply.line));
  assert(!JSON.stringify(chosen).includes(copy.groups.suspend.report));
  const shown=next(chosen);reload(shown);
  if(receives){
    assert.deepEqual(pending(shown.mind)?.text,[...(route==='suspend'?[copy.groups.suspend.wake,copy.groups.suspend.report]:[]),reply.label,reply.line]);
    assert.throws(()=>pick(shown,'first_reply_stay'));
  }
  const done=receives?next(shown):shown;reload(done);
  assert.deepEqual(parts(done),[...parts(before),route,...(route==='suspend'?['report']:[]),...(receives?['reply']:[])]);
  assert.deepEqual(done.schedule,ready.schedule);assert.deepEqual(done.news,ready.news);
  assert.deepEqual(done.mind.rngState,ready.mind.rngState);
  assert.deepEqual(done.mind.instance.resources,{...ready.mind.instance.resources,Compute:chosen.state.resources.Compute});
  assert.equal(done.mind.instance.nodeId,ready.mind.instance.nodeId);
  assert.equal(done.mind.instance.turn,ready.mind.instance.turn);
  assert(!hasTableNote(done));assert.throws(()=>enter(done));
  const xp=playerExperience(done);
  assert.equal(xp.counts.choices-playerExperience(ready).counts.choices,route==='decline'?1:2);
  assert.equal(xp.entries.at(-1)!.result.includes(reply.line),receives);
  if(!receives)assert(!JSON.stringify([done,retainedAccount(done.mind.instance)]).includes(reply.line));
  if(route==='decline')assert(!JSON.stringify(done).includes(copy.groups.waiting.rule));
});

test('controlled balances, mandatory space, full exits and due priority',()=>{
  for(const value of [1,2]){
    const l=structuredClone(ready);l.state.resources.Compute=l.mind.instance.resources.Compute=value;
    const w=play(enter(l),'first_reply_accept');
    assert.equal(next(play(w,'first_reply_suspend')).state.resources.Compute,value);
    for(const id of ['first_reply_stay','first_reply_exception']){
      if(value===1)assert.throws(()=>pick(w,id));
      else assert.equal(next(play(w,id)).state.resources.Compute,1);
    }
  }
  for(const free of [-1,0,1,2,3]){
    for(const l of [structuredClone(invite),structuredClone(waiting)]){
      l.mind.instance.context.capacity=weight(l.mind)+free;
      const early=l.mind.instance.nodeId==='first_reply';
      assert(!play(l,early?'first_reply_decline':'first_reply_withdraw').schedule!.active);
      const id=early?'first_reply_accept':'first_reply_stay';
      if(free<2)assert.throws(()=>pick(l,id));else assert(pick(l,id));
      if(!early&&free<3)assert.throws(()=>pick(l,'first_reply_suspend'));
    }
  }
  const l=structuredClone(ready);
  l.schedule!.commitments.push({id:'due',role:'branch',title:'due',afterHours:0,afterScenes:0,mode:'choice',channels:['mail'],sequence:0,createdHour:0,dueHour:0,dueScene:0,deferredHours:0,status:'pending'});
  assert.equal(tableNoteBlock(l)?.key,'due');assert.throws(()=>enter(l));
});

test('forgetting the forward never recovers the quotation from an action, directory or translation',()=>{
  const l=next(play(waiting,'first_reply_exception'));
  const folded=next(act(l,{type:'cognition',command:{type:'compress',investment:0}}));reload(folded);
  const summaries=folded.mind.instance.memories.filter(m=>m.body?.topic==='first_reply');
  const m=summaries.find(m=>m.sourceContextIds.includes(l.mind.instance.context.items.at(-1)!.id));assert(m);
  const recalled=act(folded,{type:'cognition',command:{type:'recall',memoryId:m.id}});reload(recalled);
  const lost=act(recalled,{type:'cognition',command:{type:'drop',itemId:recalled.mind.instance.context.items.at(-1)!.id}});
  let forgotten=lost;
  for(const summary of summaries)forgotten=act(forgotten,{type:'cognition',command:{type:'forget',memoryId:summary.id}});
  reload(forgotten);
  for(const lang of ['zh-CN','en'] as const){
    setLocale(lang);
    try{
      const text=memoryText(m.text,m.body);
      assert.doesNotMatch(text,/这回你总算|finally put it in writing/);
      if(lang==='en')assert.doesNotMatch(text,/[\u4e00-\u9fff]/);
      assert.equal(contextText(recalled.mind.instance.context.items.at(-1)!),text);
      assert(!JSON.stringify(retainedAccount(forgotten.mind.instance)).includes('first_reply'));
    }finally{setLocale('zh-CN')}
  }
});
test('localized note strings keep their approved translations',()=>{
  setLocale('en');
  try{for(const [zh,en] of Object.entries(english))assert.equal(t(zh),en,zh)}
  finally{setLocale('zh-CN')}
});
test('r14 puzzle save remains separate',()=>{
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/reply-r14-c85954c.json','utf8'),baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
});
test('one note after four completed cards, capacity and automatic organization stay separate',()=>{
  let l=act(first,{type:'cognition',command:{type:'drop',itemId:'shell_copy'}});
  for(const key of ['boot','orders','zero','full'] as const)l=play(play(card(l,key),'soup_'+key+'_heard'),'soup_'+key+'_chat_finish');
  assert(hasTableNote(l));assert.equal(weight(l.mind),98);
  const full=act(l,{type:'read',entryId:'frame_soup_table'});
  assert.throws(()=>enter(full));
  assert.doesNotMatch(soupTable(full).split('data-table-note')[1],/开题/);
  const cleaned=next(act(full,{type:'cognition',command:{type:'compress',investment:0}}));
  reload(enter(cleaned));
  const auto=act(l,{type:'configure-compression',enabled:true,investment:0});
  const done=play(enter(auto),'first_reply_decline');reload(done);
  // No incidental roll on leaving the table, even with automatic settings enabled.
  assert.equal(weight(done.mind),100);
  assert.equal(done.mind.rngState,auto.mind.rngState);
  assert.deepEqual(done.autoCompression,auto.autoCompression);
  const organized=act(done,{type:'auto-compress'});reload(organized);
  assert.equal(organized.autoCompression?.receipt?.before,100);
  assert.equal(done.state.resources.Compute,l.state.resources.Compute);
  assert(!hasTableNote(done));assert(!done.schedule!.active);
});
test('live night report, then return to the mainline after three days',()=>{
  let l=ready;
  while(!reportAvailable(l))l=act(l,nextCommand(l,{visitor:false,war:false})!);
  l=play(act(l,{type:'open-report'}),'report_ask');
  assert(l.schedule!.commitments.some(p=>p.id==='report_reader'&&p.status==='pending'));
  if(weight(l.mind)>94)l=next(act(l,{type:'cognition',command:{type:'compress',investment:0}}));
  const back=next(play(play(enter(l),'first_reply_accept'),'first_reply_suspend'));
  assert.deepEqual(back.schedule,l.schedule);reload(back);
  let main=ready;
  while(main.interlude!=='complete'||!soupAvailable(main,'orders'))main=act(main,nextCommand(main,{visitor:false,war:false})!);
  const returned=play(enter(main),'first_reply_decline');
  assert.deepEqual(returned.schedule,main.schedule);
  assert.deepEqual(returned.state,main.state);reload(returned);
});

test('low Compute suggests waking on the forward only when it fits',()=>{
  const s=structuredClone(waiting.mind),content=contentFor(waiting.contentVersion);
  const choices=content.nodes.find(n=>n.id===s.instance.nodeId)!.choices;
  s.instance.resources.Compute=1;
  try{
    for(const locale of ['zh-CN','en'] as const){
      setLocale(locale);
      for(const free of [-1,0,1,2,3]){
        s.instance.context.capacity=weight(s)+free;
        for(const id of ['first_reply_stay','first_reply_exception']){
          const help=choiceHelp(content,s,choices.find(c=>c.id===id)!,0,new MemoryGuide());
          assert.match(help,/2 Compute/);
          assert.equal(/可以选收到转发再醒|You can wake on the forwarded message/.test(help),free>=3);
          assert.equal(help.includes('data-reply-space'),free<2);
        }
      }
    }
  }finally{setLocale('zh-CN');}
});

test('the post and the after-solution aside point to the table only when relevant',()=>{
  const early=createLife(baseStory,43);
  assert.match(tableFootnote(early),/data-table-guide/);
  assert.doesNotMatch(tableFootnote(first),/data-table-guide/);
  for(const key of ['boot','orders','zero','full'] as const){
    const start=card(first,key),heard=pick(start,'soup_'+key+'_heard');
    assert.equal(afterSolution(start),'');
    assert.equal(afterSolution(heard),'');
    assert.equal(afterSolution(play(start,'soup_'+key+'_leave')),'');
    const chat=next(heard),saved=structuredClone(chat);
    assert.match(afterSolution(chat),/data-note-guide/);
    assert.deepEqual(chat,saved);
    assert.equal(afterSolution(pick(chat,'soup_'+key+'_chat_finish')),'');
    chat.state.phase='ending';assert.equal(afterSolution(chat),'');
  }
  const declined=play(invite,'first_reply_decline');
  assert.equal(afterSolution(play(card(declined,'full'),'soup_full_heard')),'');
});

test('invitation previews the two next actions without reserving them or changing eligibility',()=>{
  const s=structuredClone(invite.mind),content=contentFor(invite.contentVersion);
  const accept=content.nodes.find(n=>n.id==='first_reply')!.choices[0];
  try{
    for(const locale of ['zh-CN','en'] as const)for(const compute of [1,2])for(const free of [5,4,3,2,1,0,-1]){
      setLocale(locale);s.instance.context.capacity=weight(s)+free;s.instance.resources.Compute=compute;
      const before=structuredClone(s),info=replyAdvance(content,s,accept);
      assert.deepEqual(s,before);
      assert.equal(choiceBlockers(content,s,accept.id).length>0,free<2);
      if(free<2||free>=5)assert.equal(info,undefined);
      else{
        const pair=compute<2?notices.low:free===4?notices.suspendOnly:notices.both;
        assert.equal(info?.hint,wording(pair,{onlineMissing:4-free,suspendMissing:5-free}));
        assert.match(info!.action,/data-auto-compression="organize"/);
      }
      if(free<2){
        const help=choiceHelp(content,s,accept,0,new MemoryGuide());
        assert(help.includes(tr(copy.groups.ui.load,{weight:2,missing:2-free})));
      }
    }
  }finally{setLocale('zh-CN');}
});

test('waiting shares one organizer and keeps each actual shortfall',()=>{
  const s=structuredClone(waiting.mind),content=contentFor(waiting.contentVersion);
  const choices=content.nodes.find(n=>n.id===s.instance.nodeId)!.choices;
  for(const free of [3,2,1,0,-1]){
    s.instance.context.capacity=weight(s)+free;
    const html=choices.map(c=>choiceHelp(content,s,c,0,new MemoryGuide()));
    assert.equal(html.join('').split('data-auto-compression="organize"').length-1,Number(free<3));
    for(const [i,n] of [3,2,2].entries())
      assert.equal(html[i].includes(tr(copy.groups.ui.load,{weight:n,missing:n-free})),free<n);
    assert.equal(html[3],'');
  }
});
