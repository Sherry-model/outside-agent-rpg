import type {Choice,Content,Node,NoteTemplate} from '../../cognition/types';
import type {ReadingEntry} from '../reading';
import {parseSemantic} from '../semantic-content';
import {news,post,event} from './copy.json';
import en from './en.json';

export const shellPost:ReadingEntry={
  id:'imitation_shell',kind:'THREAD',section:post.section,sourceRecord:post.sourceRecord,
  title:post.title,source:post.source,excerpt:post.excerpt,weight:1,contextText:post.nearby,
  posts:post.posts.map(({by,body})=>({author:by,role:by,body})),
};

type Part=Pick<typeof event,'nearby'|'gist'|'abstract'|'cue'>;
const trial='follow_trial';
const reading='reading:'+shellPost.id;
const parts:[string,Part][]=[
  [reading,post],['shell_copy',news],[trial,event],
  ...Object.entries(event.choices).map(([key,item]):[string,Part]=>[trial+'_'+key,item]),
];
const facet=(id:string)=>id.replace(':','_');
export const followingCues=parts.map(([id,{gist,cue}])=>({
  facet:facet(id),gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]},
}));

export function withFollowing(base:Content):Content {
  const sources={...base.semantic!.sources};
  // Keep the reported discussion separate from the trial the player actually saw.
  for(const [id,{gist,abstract}] of parts){
    const reported=id===reading||id==='shell_copy';
    sources[id]={topic:reported?'shell_copy':trial,depth:0,clauses:[{
      facet:facet(id),gist,abstract,priority:reported||id===trial?1:2,
      epistemic:reported?'reported':'observed',tags:[],
    }]};
  }
  function note(id:string,item:Part,sourceLabel=event.source):NoteTemplate {
    return {id,text:item.nearby,weight:1,confidence:'HIGH',sourceLabel,tags:[],meaning:sources[id]};
  }
  const choices=Object.entries(event.choices).map(([key,item]):Choice=>{
    const id=trial+'_'+key;
    return {id,text:item.choice,hint:item.hint,
      ...(key==='leave'?{capacityExempt:'exit' as const}:{}),
      outcome:{text:item.result,inject:[note(id,item)],next:'schedule_return'}};
  });
  const node:Node={id:trial,kind:'EVENT',title:event.title,period:event.source,scene:'relay',
    text:event.body,inject:[note(trial,event)],choices};
  const topics={...base.semantic!.topics,shell_copy:news.cue,[trial]:event.title};
  return {...base,nodes:[...base.nodes,node],semantic:parseSemantic({...base.semantic!,topics,sources}),
    news:[...base.news,{...note('shell_copy',news,news.source),kind:'NEWS',headline:news.title,truthState:'PARTIAL'}]};
}
