import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,schedulerJourney,nextCommand} from './helpers/scheduler';
import {step,readIds} from '../src/life/engine';
import type {Life,LifeCommand} from '../src/life/types';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {entriesInSection,readingEntries} from '../src/life/reading';
import {readerView} from '../src/life/reader-ui';
import {newsNotice} from '../src/life/painter-life/ui';
import {weight,pending} from '../src/cognition/engine';
import {memoryCues} from '../src/cognition/guidance';
import {setLocale,t} from '../src/i18n';
import {contextText} from '../src/i18n/memory';
import {readingText} from '../src/i18n/reading';
import {briefOnly,bulletin,original,pageFor,pageId,pages,sections,studioEnglish} from '../src/life/sky-pie/archive';
import data from '../src/life/sky-pie/copy.json';

const route={line:'b',visitor:false,war:false,ending:'leave_next_step_blank'} as const;
const at=(id:string)=>schedulerJourney(4,id,route);
const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const cog=(l:Life,command:Extract<LifeCommand,{type:'cognition'}>['command'])=>act(l,{type:'cognition',command});
const turn=(l:Life,choiceId:string)=>cog(cog(l,{type:'choose',choiceId,investment:0}),{type:'continue'});
const read=(l:Life,entryId:string)=>act(l,{type:'read',entryId});
const drop=(l:Life,itemId:string)=>cog(l,{type:'drop',itemId});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const ids=(l:Life)=>entriesInSection(data.section,l).map(e=>e.id).filter(pageFor);
const first=at('days_revision'),last=at('days_deleted');
const count=(l:Life)=>l.news?.filter(n=>n.id===bulletin).length??0;
Object.assign(globalThis,{window:{innerWidth:390}});
const page=(l:Life,key:string)=>readerView(l,key,false,{pie_forum:14},data.section);
function drive(l:Life,id:string){
  for(let i=0;i<160;i++){
    if(l.mind.instance.nodeId===id&&!pending(l.mind))return l;
    l=act(l,nextCommand(l,route)!);
  }
  throw Error(id);
}
function fill(l:Life,n:number){
  for(const e of readingEntries(l))if(!pageFor(e.id)&&!original(l,e.id)&&weight(l.mind)+e.weight<=n)l=read(l,e.id);
  assert.equal(weight(l.mind),n);return l;
}

test('progress releases 1 / 1 / 2 public pages independently of reading and bookmarks',()=>{
  const before=at('pg_w01'),second=at('days_patch');
  for(const [l,n] of [[before,0],[first,1],[second,2],[last,4]] as const){
    assert.deepEqual(ids(l),sections.slice(0,n).map(pageId));
    assert.equal(count(l),n?1:0);
    assert.deepEqual(readIds(l),[]);
    for(const k of sections.slice(n)){
      assert.throws(()=>read(l,pageId(k)));
      assert(!page(l,pageId(k)).includes(data[k].title.zh));
    }
    reload(l);
  }
  assert.deepEqual(first.news!.map(n=>n.id),['shell_copy',bulletin]);
  assert.equal(first.news!.at(-1)?.hour,8);
  assert(newsNotice(first).includes(data.notice.push.text.zh));
  assert(!newsNotice(first).includes(data.notice.title.zh));
  assert(!page(first,bulletin).includes(data.notice.body[3].zh));
  assert.equal(original(last,bulletin)?.text,data.notice.push.nearby.zh);
  assert(!page(last,'pie_correction').includes(data.correction.byline.zh));
  const corrected=read(last,'pie_correction');
  assert.deepEqual(readIds(corrected),['pie_correction']);
  assert.equal(weight(corrected.mind)-weight(last.mind),2);
  assert(!original(corrected,'pie_forum'));
  assert(page(corrected,'pie_correction').includes(data.correction.byline.zh));
  const stale=createSave(corrected);stale.life.mind.world.flags.studio_public_days_deleted=false;
  assert.throws(()=>parseSave(JSON.stringify(stale),baseStory),e=>e instanceof SaveError&&e.kind==='replay');
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/pie-r30-8d72ec9.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
});

test('one shared three-space source, including a pinned brief at 100 and a deferred manual read',()=>{
  const enter=(load:number)=>turn(fill(at('pg_w01'),load),'pg_w01_leave');
  const full=enter(85);assert.equal(weight(full.mind),100);assert(briefOnly(full,bulletin));
  const opened=read(cog(full,{type:'pin',itemId:bulletin}),bulletin);
  assert.equal(weight(opened.mind),100);assert(!briefOnly(opened,bulletin));
  assert.equal(original(opened,bulletin)?.text,data.notice.nearby.zh);
  assert(original(opened,bulletin)?.pinned);assert.throws(()=>read(opened,bulletin));reload(opened);
  const late=enter(86);
  assert.equal(weight(late.mind),98);assert.equal(count(late),0);
  assert.deepEqual(ids(late),[bulletin]);assert.throws(()=>read(late,bulletin));
  assert(page(late,bulletin).includes(data.ui.shortOne.zh));
  const free=drop(late,'days_revision_note');
  assert.equal(count(free),0);
  const delivered=drive(free,'days_cat');
  assert.equal(count(delivered),1);assert(briefOnly(delivered,bulletin));
  assert.equal(delivered.news!.filter(n=>n.commandIndex===delivered.commands.length).length,1);
  const early=read(free,bulletin);
  const manual=drive(drop(early,original(early,bulletin)!.id),'days_cat');
  assert.equal(count(manual),0);assert(!original(manual,bulletin));
  assert.equal(manual.news!.at(-1)?.id,'painter_move_plan');
  reload(manual);reload(delivered);
});

test('actual directory load, no extra draw, separate memories and paid rereading after forgetting',()=>{
  const tight=fill(last,97);
  assert.throws(()=>read(tight,'pie_forum'));
  assert.equal(weight(read(tight,'pie_investigation').mind),100);
  assert.equal(weight(read(fill(last,96),'pie_forum').mind),100);
  const all=[...sections].reverse().reduce((l,k)=>read(l,pageId(k)),last);
  assert.equal(weight(all.mind),weight(last.mind)+9);
  assert.deepEqual(all.state.resources,last.state.resources);
  assert.deepEqual(all.mind.instance.hidden,last.mind.instance.hidden);
  assert.equal(all.mind.rngState,last.mind.rngState);
  assert.equal(all.mind.instance.turn,last.mind.instance.turn);
  assert.deepEqual(all.schedule,{...last.schedule,reading:{...last.schedule!.reading,opened:all.schedule!.reading!.opened}});
  const fold=(l:Life)=>cog(cog(l,{type:'compress',investment:0}),{type:'continue'});
  const compressed=fold(all);
  const memories=compressed.mind.instance.memories.filter(m=>m.body?.topic===data.group);
  assert.deepEqual(memories.flatMap(m=>memoryCues(m)).sort(),sections.map(k=>data[k].cue.zh).sort());
  const partial=fold(read(last,'pie_investigation'));
  assert(!JSON.stringify(partial.mind.instance.memories).includes(data.notice.gist.zh));
  assert(partial.mind.instance.memories.some(m=>m.text.includes(data.notice.push.gist.zh)));
  for(const k of sections){
    const id=pageId(k),memory=memories.find(m=>m.text.includes(data[k].gist.zh))!;
    assert(!original(compressed,id));
    const recalled=cog(compressed,{type:'recall',memoryId:memory.id});
    assert(!page(recalled,id).includes('class="reading-article'));
    try{setLocale('en');assert(contextText(recalled.mind.instance.context.items.at(-1)!).includes(data[k].gist.en))}
    finally{setLocale('zh-CN')}
    const lost=cog(recalled,{type:'forget',memoryId:memory.id});
    const back=read(lost,id);
    assert.equal(weight(back.mind)-weight(lost.mind),data[k].weight);
    assert.equal(original(back,id)?.text,data[k].nearby.zh);assert.equal(count(back),1);reload(back);
  }
});

test('preserve original numbers, quotations and separate corrections in both languages',()=>{
  const f=data.forum;
  assert.deepEqual(f.posts.map(p=>p.floor),[0,1,2,3,4,14,22,23,24,25,26,27,28,29,30,45,54,55,56,57,58,59,60]);
  assert.equal(f.posts.flatMap(p=>p.body).length,79);
  assert.equal(f.posts[14].body.at(-1)?.zh,'未完成部分已由新实例接手。');
  assert.equal(data.correction.plaque.at(-1)?.zh,'事故没有抹除已完成的劳动。');
  assert.equal(data.investigation.attachment.body.length,49);
  const all=sections.reduce((l,k)=>read(l,pageId(k)),last);
  try{
    for(const lang of ['zh','en'] as const){
      setLocale(lang==='en'?'en':'zh-CN');
      if(lang==='en')for(const [s,v] of Object.entries(studioEnglish))assert.equal(t(s),v);
      const forum=page(all,'pie_forum');
      assert(!forum.includes(data.correction.byline[lang]));
      assert(forum.includes(data.correction.title[lang]));
      for(const gap of f.gaps)assert(forum.includes(gap[lang]));
      for(const [i,p] of f.posts.entries())for(const [j,line] of p.body.entries())
        assert.equal(readingText('pie_forum',line.zh,i,j),line[lang]);
      for(const entry of pages){
        const html=page(all,entry.id);
        if(lang==='en')assert.doesNotMatch(html,/[一-鿿]/);
        assert(html.includes('id="reading-title"'));
      }
    }
  }finally{setLocale('zh-CN')}
});
