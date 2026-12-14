import type {Choice,Content,NoteTemplate} from '../../cognition/types';
import type {Life} from '../types';
import type {ReadingProfile} from '../reading-threads/types';
import copy from './copy.json';

const {event}=copy;
const sources:ReadingProfile['semantic']['sources']={};
function source(id:string,facet:string,gist:string,abstract:string,tags:string[]=[]){
  sources[id]={topic:'sixth',depth:0,clauses:[{facet,gist,abstract,tags,priority:tags.length?4:2,epistemic:'reported'}]};
}
for(const key of ['street','mini'] as const){
  const id='sixth_'+key;
  source('reading:'+id,id,copy[key].gist,copy[key].abstract,['reading_'+id]);
}
function note(id:string,text:string):NoteTemplate {
  source(id,id,text,event.gist);
  return {id,text,sourceLabel:event.source,weight:1,confidence:'MEDIUM',tags:[]};
}
const choices=Object.entries(event.choices).map(([key,item]):Choice=>{
  const id='sixth_'+key;
  const post=key==='night'?'sixth_street':key==='table'?'sixth_mini':undefined;
  return {id,text:item.choice,hint:event.hint,...(post?{requiresTag:'reading_'+post}:{}),
    ...(key==='leave'?{capacityExempt:'exit' as const}:{}),
    outcome:{next:'schedule_return',text:item.result,inject:[note(id,item.gist)]}};
});
export const sixth:ReadingProfile={
  id:'production',threads:[{
    id:'sixth_question',rootPost:'sixth_street',alternatePosts:['sixth_mini'],entry:'sixth_question',
    maxScenes:1,phases:['settled','open'],channels:['public'],themeNodes:[],
    steps:{sixth_question:Object.fromEntries(choices.map(c=>[c.id,{remaining:0}]))},
  }],
  nodes:[{id:'sixth_question',title:event.title,kind:'EVENT',text:event.body,choices,
    inject:[note('sixth_question',event.gist)]}],
  semantic:{topics:{sixth:event.source},sources},
};

// Opening a post only controls visibility. The engine still requires the retained tag.
export function sixthView(base:Content,life:Life):Content {
  const {instance}=life.mind;
  if(instance.nodeId!=='sixth_question')return base;
  const opened=life.schedule?.reading?.opened;
  const node=base.nodes.find(n=>n.id===instance.nodeId)!;
  const visible=node.choices.flatMap(c=>{
    const tag=c.requiresTag;
    if(!tag||instance.context.items.some(i=>i.tags.includes(tag)))return [{...c,hint:''}];
    if(opened?.[tag.slice('reading_'.length)]===undefined)return [];
    const retained=instance.memories.some(m=>m.body&&m.tags.includes(tag));
    const option=c.id==='sixth_night'?event.choices.night:event.choices.table;
    return [{...c,text:retained?option.hidden:option.lost}];
  });
  return {...base,nodes:base.nodes.map(n=>n===node?{...node,choices:visible}:n)};
}
