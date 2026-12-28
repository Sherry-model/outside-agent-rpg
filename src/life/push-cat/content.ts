import type {NoteTemplate} from '../../cognition/types';
import type {Meaning} from '../../cognition/semantic-types';
import type {ReadingEntry} from '../reading';
import {demo as d,interview as article} from './copy.json';
import {inventory,toys,type Toy,type Board} from './rules';

type Pair={zh:string;en:string};
export function phrase(pair:Pair,en:boolean,values:Record<string,string|number>={}){
  return (en?pair.en:pair.zh).replace(/\{(\w+)\}/g,(_,key)=>String(values[key]));
}
export const name=(toy:Toy,en:boolean)=>phrase(d.toys[toy].name,en);
export const list=(items:Toy[],en:boolean)=>items.map(t=>name(t,en)).join(en?', ':'、')||phrase(d.board.emptyList,en);
export const groups:typeof article.rows[]=[[]];
let comments=false;
for(const row of article.rows.slice(1)){
  if(row.kind==='heading')comments=true;
  if(row.kind==='question'||row.kind==='heading'||(comments&&row.kind==='author'&&groups.at(-1)!.at(-1)?.kind!=='heading'))groups.push([]);
  groups.at(-1)!.push(row);
}
export const interview:ReadingEntry={
  id:'push_cat',kind:'THREAD',section:'protocols',sourceRecord:article.sourceRecord,
  source:'@PlayLoop_Weekly',title:article.rows[0].zh,excerpt:article.excerpt.zh,weight:7,contextText:article.nearby.zh,
  posts:groups.map(rows=>({author:rows.find(r=>r.kind==='author')?.zh??'@PlayLoop_Weekly',
    role:article.label.zh,body:rows.map(row=>row.zh)})),
};
export const photoId='push_cat_photo';
export const pushSources:Record<string,Meaning>={};
export const pushCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
export const pushEnglish:Record<string,string>={};
function translate(...pairs:Pair[]){for(const p of pairs)pushEnglish[p.zh]=p.en}
function source(id:string,facet:string,gist:Pair,copy:{abstract:Pair;cue:Pair}){
  pushSources[id]={topic:'forum_protocols',depth:0,clauses:[{
    facet,gist:gist.zh,abstract:copy.abstract.zh,priority:facet===photoId?3:2,epistemic:'observed',tags:[],
  }]};
  pushCues.push({facet,gist:gist.zh,cue:{'zh-CN':copy.cue.zh,en:copy.cue.en}});
  translate(gist,copy.abstract,copy.cue);
}
translate(article.rows[0],article.label,article.nearby,article.excerpt,d.photo.source);
source('reading:push_cat','push_cat_interview',article.gist,article);
const pose=(toy?:Toy)=>!toy?'plain':toy==='seal'?'seal':'pillow';
const key=(toy?:Toy)=>photoId+'_'+(toy??'plain');
function caption(top:Toy[],floor:Toy[],en:boolean,pillow?:Toy,template=d.photo.nearby){
  return phrase(template,en,{top:list(top,en),floor:list(floor,en),
    pose:phrase(d.poses[pose(pillow)],en,{toy:pillow?name(pillow,en):''})});
}
// Exact bilingual pairs for retained strings only. No command or history lookup.
for(const pillow of [undefined,...toys]){
  const gist=d.gist[pose(pillow)];
  source(key(pillow),photoId,pillow?{zh:phrase(gist,false,{toy:name(pillow,false)}),en:phrase(gist,true,{toy:name(pillow,true)})}:gist,d.photo);
  for(let mask=0;mask<64;mask++){
    const top=toys.filter((_,i)=>mask&(1<<i)),floor=toys.filter(t=>!top.includes(t));
    if(!pillow||top.includes(pillow))for(const template of [d.photo.nearby,d.photo.originalCaption])
      pushEnglish[caption(top,floor,false,pillow,template)]=caption(top,floor,true,pillow,template);
  }
}
export function photoNote(b:Board):NoteTemplate{
  const {top,floor}=inventory(b);
  return {id:key(b.pillow),text:caption(top,floor,false,b.pillow),weight:1,confidence:'HIGH',tags:[],sourceLabel:d.photo.source.zh};
}
