import copy from './copy.json';
import type {Life} from '../types';
import type {ReadingEntry} from '../reading';

export const bulletin='pie_notice';
export const sections=['notice','investigation','forum','correction'] as const;
export type Page=typeof sections[number];
export const pageId=(key:Page)=>'pie_'+key;
export const pageFor=(id:string)=>sections.find(k=>pageId(k)===id);
export const releaseFlag=(node:string)=>'studio_public_'+node;
export interface Pair {zh:string;en:string;kind?:string}
interface Block {author:Pair;role:Pair;lines:Pair[]}
const {notice,investigation,forum,correction,ui}=copy;
const file=investigation.attachment;
const both=(text:string)=>({zh:text,en:text});
const blocks:Record<Page,Block[]>={
  notice:[{author:notice.source,role:notice.period,lines:notice.body}],
  investigation:[{author:investigation.source,role:investigation.period,lines:investigation.body}],
  forum:forum.posts.map(p=>({author:both(p.author),role:p.floor?both('#'+p.floor):forum.op,lines:p.body})),
  correction:[{author:correction.byline,role:correction.period,lines:[...correction.body,correction.label,...correction.plaque]}],
};
// Each original article has its own bookmark, under the same attachment.
for(const line of file.body){
  if(line.kind==='heading')blocks.investigation.push({author:file.source,role:file.label,lines:[]});
  blocks.investigation.at(-1)!.lines.push(line);
}
export const pages:ReadingEntry[]=sections.map(key=>{
  const d=copy[key];
  return {id:pageId(key),section:copy.section,weight:d.weight,kind:key==='forum'?'THREAD':'NOTICE',
    ...('sourceRecord' in d?{sourceRecord:d.sourceRecord}:{}),
    source:d.source.zh,title:d.title.zh,excerpt:d.excerpt.zh,contextText:d.nearby.zh,
    posts:blocks[key].map(b=>({author:b.author.zh,role:b.role.zh,body:b.lines.map(l=>l.zh)}))};
});
export function published(l:Life,id:string){
  const key=pageFor(id);
  return !key||l.mind.world.flags[releaseFlag(copy[key].release)]===true;
}
export const original=(l:Life,id:string)=>l.mind.instance.context.items.find(i=>i.sourceId===id&&!i.memoryId);
export function briefOnly(l:Life,id:string){
  const item=id===bulletin&&original(l,id);
  return !!item&&!item.tags.includes('reading_'+bulletin);
}
export function articlePair(id:string,index:number,row?:number){
  const page=pageFor(id),post=page&&blocks[page][index];
  return row===undefined?post?.author:post?.lines[row];
}
const memoryParts=[...sections.map(key=>({facet:pageId(key),part:copy[key]})),{facet:'pie_brief',part:notice.push}];
export const studioCues=memoryParts.map(({facet,part})=>({facet,gist:part.gist.zh,cue:{'zh-CN':part.cue.zh,en:part.cue.en}}));
const labels:Pair[]=[...Object.values(ui),forum.board,forum.archive,...forum.gaps,notice.push.open,notice.push.text,
  file.label,file.title,file.version,file.source,correction.byline,
  ...sections.flatMap(k=>[copy[k].source,copy[k].title,copy[k].period,copy[k].excerpt]),
  ...memoryParts.flatMap(({part})=>[part.nearby,part.gist,part.abstract,part.cue])];
export const studioEnglish=Object.fromEntries(labels.map(p=>[p.zh,p.en]));
