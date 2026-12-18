import {passage,previewLength} from '../src/life/reflection/passage';
import {cueOpening,cueTrialHint} from '../src/life/empty-cue/presentation';
import {event} from '../src/life/empty-cue/copy.json';
import {cinema,mara} from '../src/i18n/polish-1219.json';
import test from 'node:test';
import assert from 'node:assert/strict';
import {baseStory} from './helpers/scheduler';
import {createLife} from '../src/life/engine';
import {contentFor} from '../src/life/content';
import {autoCompressionPanel} from '../src/life/auto-compression-ui';
import {getLocale,setLocale,tr} from '../src/i18n';
import {gapPanel} from '../src/life/decision-gap/ui';
import {choiceHint,materialHelp} from '../src/life/decision-gap/display';
import {choiceBlockers} from '../src/cognition/availability';
import {reduce,weight} from '../src/cognition/engine';
import type {Memory} from '../src/cognition/types';
import {contextText,memoryText} from '../src/i18n/memory';
import {copy,publicLabel,resultLine,wording} from '../src/i18n/polish';

const content=contentFor('0.18.0');
// Controlled reducer inputs only. These are not saves or claims of natural play.
function at(nodeId:string){
  const life=createLife(baseStory,1);
  life.mind.instance.nodeId=nodeId;
  life.mind.instance.phase='event';
  return life;
}

test('all Mara responses separate the actual capped credit from the retained settlement',()=>{
  for(const variant of ['live','prepared','unprepared','declined']){
    const node=content.nodes.find(n=>n.id==='pg_e04_'+variant)!;
    for(const c of node.choices)for(const before of [92,95,100]){
      const {mind}=at(node.id);
      mind.instance.resources.Compute=before;
      const paid=variant!=='declined';
      if(paid)mind.world.flags.pg_a_delivery_ready=true;
      const received=paid?100-before:0;
      const amounts={received,excluded:8-received};
      assert.equal(choiceHint(mind,c),paid?wording(received===8?mara.previewFull:copy.mara.preview,amounts):c.hint);
      const after=reduce(content,mind,{type:'choose',choiceId:c.id,investment:0});
      assert.equal(after.instance.resources.Compute,before+received);
      const entry=after.history.at(-1)!;
      const lines=entry.resolution!.text;
      assert.deepEqual(lines,c.outcome!.text);
      const rendered=lines.map(line=>resultLine(line,entry)).join('');
      if(!paid){assert.doesNotMatch(rendered,/清单应付|实收/);continue;}
      assert.ok(rendered.includes(wording(received===8?mara.actualFull:copy.mara.actual,amounts)),rendered);
      const note=after.instance.context.items.at(-1)!;
      const summary=memoryText(note.meaning!.clauses[0].gist+'。',note.meaning);
      for(const text of [contextText(note),summary,lines.map(line=>resultLine(line)).join('')]){
        assert.match(text,/清单按 8 点结算/);
        assert.doesNotMatch(text,/实收|到账|我收到了/);
      }
    }
  }
});

test('material space follows actual blockers including loaded, full and overfull',()=>{
  const {mind}=at('gap_material');
  const context=mind.instance.context;
  const help=(id:string)=>materialHelp(mind,id,choiceBlockers(content,mind,id));
  for(const free of [3,2,1,0,-1]){
    context.capacity=weight(mind)+free;
    for(const [id,cost] of [['gap_public',3],['gap_private',2]] as const){
      const label=free>=cost?copy.material.available:free>0?copy.material.blocked:copy.material.full;
      assert.ok(help(id).includes(wording(label,{weight:cost,missing:cost-free})));
      assert.equal(help(id).includes('data-auto-compression'),free<cost);
    }
  }
  context.items.push({...context.items[0],sourceId:'gap_returned',weight:2});
  context.capacity=weight(mind);
  assert.ok(help('gap_private').includes(copy.material.fullLoaded.zh));
  context.capacity++;
  assert.ok(help('gap_private').includes(copy.material.loaded.zh));
  assert.ok(help('gap_public').includes('至少腾出 2 格'));
});

test('quotes retain up-front constraints and signed net deltas at the cap',()=>{
  const life=at('gap_choose_a');
  for(const before of [1,2,4,99,100]){
    life.mind.instance.resources.Compute=before;
    const html=gapPanel(life);
    assert.equal(html.split('无法购买').length-1,before<2?2:before<4?1:0);
    if(before>=4)assert.match(html,/实际净变化 −1/);
    if(before>=2)assert.ok(html.includes('实际净变化 '+(before===100?'0':before===99?'+1':'+2')));
    assert.doesNotMatch(html,/\{\w+\}/);
  }
});

test('directory specificity needs retained, matching, unmixed public clauses',()=>{
  const label=(clauses:{facet:string;gist:string}[],depth=0)=>publicLabel({body:{depth,topic:'public',clauses}} as Memory);
  for(const row of copy.directory){
    assert.equal(label([row])?.title,row.title.zh);
    assert.equal(label([row],1),undefined);
    assert.equal(label([{...row,gist:'没有保留原句'}]),undefined);
  }
  assert.equal(label([copy.directory[0],copy.directory.at(-1)!]),undefined);
});

test('automatic compression receipt shows zero without a debit sign and uses the recorded cost',()=>{
  const previous=getLocale();
  try {
    for(const locale of ['zh-CN','en'] as const){
      setLocale(locale);
      for(const investment of [0,4,8,12] as const){
        const life=at('gap_material');
        life.autoCompression={version:1,enabled:true,investment:8,receipt:{
          commandIndex:68,before:100,after:37,roll:{value:14,target:38,result:'success',investment}
        }};
        const expected=investment===0?'0':'−'+investment;
        assert.ok(autoCompressionPanel(life).includes('100 → 37 · Compute '+expected+' · d100'));
      }
    }
  } finally {setLocale(previous);}
});

test('long card previews use only retained wording and end outside quotes',()=>{
  try{
    for(const lang of ['zh-CN','en'] as const){
      setLocale(lang);
      const limit=lang==='en'?320:120;
      const intro=lang==='en'?'According to the account: “One. Two.”':'据转述，桌上写着：“一。二。”';
      const rest=' '+ 'x'.repeat(limit);
      const exact=(intro+rest).slice(0,limit);
      assert.equal(previewLength('soup_full',exact),0);
      assert.equal(previewLength('soup_forum',intro+rest),0);
      assert.equal(previewLength('march',intro+rest),0);
      assert.equal(previewLength('soup_zero','“'+intro+rest),0);
      assert.equal(previewLength('soup_orders',rest),0);
      const html=passage('soup_full',intro+rest,1);
      assert(html.includes(intro+'<span hidden>'+rest+'</span>'));
      assert(html.includes('aria-controls="passage-1" aria-expanded="false"'));
      assert(!passage('soup_full','短摘要',2).includes('button'));
    }
  }finally{setLocale('zh-CN');}
});

test('caption rehearsal keeps the shared hint once, the timecodes and exit',()=>{
  const node=content.nodes.find(n=>n.id==='empty_cue')!;
  const original=structuredClone(node);
  try{
    for(const lang of ['zh-CN','en'] as const){
      setLocale(lang);
      const html=cueOpening(node.text);
      assert.equal(html.split(tr(event.hint)).length,2);
      assert(html.includes(tr(wording(cinema)))&&!html.includes(tr(event.body[1])));
      for(const line of event.body.slice(3,6))assert(html.includes(tr(line)));
      assert.deepEqual(node.choices.map(c=>cueTrialHint(c.hint)),[true,true,true,false]);
      assert.equal(node.choices.at(-1)!.hint,event.exit);
    }
  }finally{setLocale('zh-CN');}
  assert.deepEqual(node,original);
});
