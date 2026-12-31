import type {Content} from '../../cognition/types';
import type {ReadingEntry} from '../reading';
import type {Life} from '../types';
import {parseSemantic} from '../semantic-content';
import {days_tickets as desk,days_echo as pickup,post} from './copy.json';
import en from './en.json';
import floors from './floors.json';
import {deposit} from './rules';

const thread='north_window';
export const northPost:ReadingEntry={
  id:thread,kind:'THREAD',sourceRecord:post.id,section:post.section,weight:7,
  title:post.title,source:post.source,excerpt:post.excerpt,contextText:post.nearby,
  posts:floors.map(({floor,author,body})=>({
    author:author.zh,role:floor?floor+'L':'楼主',body:body.map(row=>row.zh),
  })),
};
const cue=(facet:string,gist:string,label:string)=>({facet,gist,cue:{'zh-CN':label,en:en[label as keyof typeof en]}});
export const deskCues=[cue(thread,post.gist,post.cue),cue('decision_echo_exact_0',pickup.gistExact,pickup.cue),
  cue('decision_echo_reissue_0',pickup.gistReissue,pickup.cue)];

export function withDesk(base:Content):Content{
  const sources={...base.semantic!.sources};
  sources['reading:'+thread]={topic:'daily_forum',depth:0,clauses:[{facet:thread,gist:post.gist,abstract:post.abstract,
    priority:2,epistemic:'observed',tags:[]}]};
  const nodes=base.nodes.map(source=>{
    if(source.id==='days_tickets')return {...source,text:[...source.text.slice(0,3),desk.lastParagraph,desk.ask]};
    if(source.id!=='days_echo')return source;
    const n=structuredClone(source);
    n.title=pickup.title;n.text=[pickup.arrival,pickup.turn,pickup.check,pickup.options];
    for(const c of n.choices){
      if(c.id!=='echo_exact'&&c.id!=='echo_reissue')continue;
      const out=c.outcome!,note=out.inject![0];
      out.text=[pickup[c.id]];note.text=pickup[c.id];note.sourceLabel=pickup.source;
      const meaning=structuredClone(sources[note.id]);
      meaning.clauses[0].gist=c.id==='echo_exact'?pickup.gistExact:pickup.gistReissue;
      meaning.clauses[0].abstract=pickup.abstract;
      sources[note.id]=meaning;note.meaning=meaning;
    }
    return n;
  });
  return {...base,nodes,semantic:parseSemantic({...base.semantic!,sources})};
}

// Only the desk can return a new original. Never rebuild a lost item in display or recall.
export function handOver(base:Content,life:Life,id:string){
  if(life.contentVersion!=='0.18.0'||life.mind.instance.nodeId!=='days_echo'||(id!=='echo_exact'&&id!=='echo_reissue'))return base;
  const record=deposit(life);
  if(!record)throw Error('当前不能执行此行动。');
  const {note,reply}=pickup.originals[record.message];
  const sheet=[pickup.noteLabel,note,pickup.replyLabel,reply];
  const nodes=base.nodes.map(node=>{
    if(node.id!=='days_echo')return node;
    const n=structuredClone(node),out=n.choices.find(c=>c.id===id)!.outcome!;
    out.text=[pickup[id],pickup.source,...sheet];
    out.inject![0].text=sheet.join('\n');
    return n;
  });
  return {...base,nodes};
}
