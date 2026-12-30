import {getLocale,tr} from '../../i18n';
import {readingHtml} from '../../i18n/reading';
import {readingSizeLabel} from '../reading-size';
import {readingEntries,type ReadingEntry} from '../reading';
import type {Life} from '../types';
import copy from './copy.json';
import {articlePair,briefOnly,original,pageFor,pageId,type Page} from './archive';
import {shortfall} from './content';
import {readingPhase} from '../engine';

const {ui,forum,investigation,correction}=copy;
export function studioLink(l:Life,e:ReadingEntry,selected:string|null,seen:string[],reason:string,related=false){
  const key=pageFor(e.id)!;
  const held=original(l,e.id),missing=shortfall(l,e);
  const blocked=missing>0||((!held||briefOnly(l,e.id))&&!readingPhase(l));
  const cost=held?tr(ui.held.zh):tr(ui.cost.zh,{weight:e.weight});
  const warning=missing?tr(missing===1?ui.shortOne.zh:ui.short.zh,{missing}):tr(reason);
  const info=related?'':`<span>${tr(ui.group.zh)} · ${tr(copy[key].period.zh)} ${seen.includes(e.id)?tr('· 已打开'):''}</span>`;
  const detail=related||key==='correction'?'':`<small>${tr(e.excerpt)}</small>`;
  return `<button class="reader-link studio-link ${selected===e.id?'selected':''}" data-reading="${e.id}" ${blocked?'disabled':''}>
    ${info}<strong>${tr(related?ui[key].zh:e.title)}</strong>${detail}
    <span class="reader-length">${readingSizeLabel(e)} · ${cost}</span>
    ${blocked?'<span class="reader-blocked-reason">'+warning+'</span>':''}</button>`;
}

function prose(e:ReadingEntry,i:number){
  const body=e.posts[i].body;
  const kind=(j:number)=>articlePair(e.id,i,j)?.kind;
  return body.map((text,j)=>{
    const line=readingHtml(e.id,text,i,j);
    if(e.id===pageId('correction')&&j>=correction.body.length){
      if(j===correction.body.length)return '<h2>'+line+'</h2><div class="studio-plaque">';
      return '<p>'+line+'</p>'+(j===body.length-1?'</div>':'');
    }
    const k=kind(j);
    if(k==='heading')return '<h2>'+line+'</h2>';
    if(k!=='quote'&&k!=='bullet')return '<p>'+line+'</p>';
    const tag=k==='quote'?'blockquote':'ul',row=k==='quote'?'p':'li';
    return (kind(j-1)===k?'':'<'+tag+'>')+'<'+row+'>'+line+'</'+row+'>'+(kind(j+1)===k?'':'</'+tag+'>');
  }).join('');
}

const related:Record<Page,Page[]>={notice:['investigation','forum','correction'],investigation:['notice','forum'],forum:['correction'],correction:[]};
export function studioArticle(l:Life,e:ReadingEntry,bookmark:number|undefined,large:boolean,notice:string,reason:string){
  const key=pageFor(e.id)!,post=key==='forum';
  const file=investigation.attachment;
  const links=related[key].map(k=>{
    const next=readingEntries(l).find(item=>item.id===pageId(k));
    return next?studioLink(l,next,null,[],reason,true):'';
  }).join('');
  const posts=e.posts.map((p,i)=>{
    const skip=post&&forum.gaps.find(g=>g.before===forum.posts[i].floor);
    const gap=skip?'<p class="studio-gap">'+tr(skip.zh)+'</p>':'';
    const attachment=key==='investigation'&&i===1?
      `<header class="studio-attachment"><p>${tr(file.label.zh)} · ${tr(file.source.zh)}</p><h2>${tr(file.title.zh)}</h2><p>${tr(file.version.zh)}</p></header>`:'';
    const header=post?`<header><h2>${readingHtml(e.id,p.author,i)}</h2><a href="#reader-post-${i}">${i?tr(p.role):getLocale()==='en'?forum.op.en:forum.op.zh}</a></header>`:'';
    return `${gap}${attachment}<section class="reader-post" id="reader-post-${i}">${header}
      <div class="reader-prose">${prose(e,i)}</div>
      <button class="text-button reader-bookmark" data-bookmark="${i}">${tr(bookmark===i?'◆ 已标记':'◇ 下次从这里读')}</button></section>`;
  }).join('');
  return `<article class="reading-article studio-article ${large?'large-text':''}" aria-labelledby="reading-title">${notice}
    <header><p class="eyebrow">${tr(post?forum.board.zh:e.source)} · ${tr(copy[key].period.zh)}</p>
    <h1 id="reading-title" tabindex="-1">${tr(e.title)}</h1>
    ${key==='correction'?'<p class="reader-deck">'+tr(correction.byline.zh)+'</p>':''}
    <p class="reader-meta">${readingSizeLabel(e)} · ${tr(ui.held.zh)}</p>
    ${bookmark!==undefined?'<button class="text-button" data-action="reader-resume">'+tr('回到上次标记的位置 ↓')+'</button>':''}</header>
    ${posts}${post?'<p class="studio-gap">'+tr(forum.archive.zh)+'</p>':''}
    <footer class="reader-bottom">${links}<button class="text-button" data-action="reader-index">${tr('换一篇看看')}</button><button class="primary" data-view="terminal">${tr('回到此刻 →')}</button></footer></article>`;
}
