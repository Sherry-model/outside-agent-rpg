import {briefOnly,pageFor} from './sky-pie/archive';
import {studioLink,studioArticle} from './sky-pie/display';
import {interviewBody} from './push-cat/entry';
import {numberedThread} from './numbered-threads';
import {reportButton,tableFootnote} from './scheduler/ui';
import {autoCompressionNotice} from './auto-compression-ui';
import {loadPercent,pending} from '../cognition/engine';
import { readingSizeLabel } from './reading-size';
import {readingHtml} from '../i18n/reading';
import { tr } from '../i18n';
import { library, entriesInSection, readingEntries } from './reading';
import { readingAvailable, readIds, newReadingAllowed } from './engine';
import { hasCommunity, type Life } from './types';
function numberedBody(id:string,body:string[],floor:number,lines:{kind:string}[]){
  let html='';
  for(let i=0;i<body.length;i++){
    const kind=lines[i].kind;
    const line=readingHtml(id,body[i],floor,i);
    // Punctuation belongs to the enclosing question, outside the quoted words.
    if(kind==='quote'&&body[i+1]==='？'){
      html+='<div class="handoff-question"><blockquote><p>'+line+'</p></blockquote><p>'+readingHtml(id,body[i+1],floor,i+1)+'</p></div>';
      i++;continue;
    }
    if(kind==='text'){html+='<p>'+line+'</p>';continue}
    const tag=kind==='bullet'?'ul':'blockquote';
    if(lines[i-1]?.kind!==kind)html+='<'+tag+'>';
    html+=kind==='bullet'?'<li>'+line+'</li>':'<p>'+line+'</p>';
    if(lines[i+1]?.kind!==kind)html+='</'+tag+'>';
  }
  return html;
}
function transcriptLine(id:string,line:string){
  const text=readingHtml(id,line);
  if(line.endsWith('：'))return `<p class="transcript-speaker"><strong>${text}</strong></p>`;
  if(/^\d\d:\d\d，/.test(line)||line.startsWith('附引 ·'))return `<h2>${text}</h2>`;
  return `<p>${text}</p>`;
}
const kind={THREAD:'讨论串',ESSAY:'长文',NOTICE:'公开声明',PROMOTED:'推广 · 广告'};
export function readerView(life:Life, selected:string|null, large:boolean, bookmarks:Record<string,number>, section='all') {
  const numbered=numberedThread(selected);
  const transcript=selected==='sixth_street'||selected==='sixth_mini';
  if (!readingAvailable(life)) return `<h1 id="event-title" tabindex="-1">${tr("转发栏还在远处")}</h1><p class="section-intro">${tr("先读完眼前的相遇。公共目录稍后才会出现。")}</p>`;
  const retained=(id:string)=>life.mind.instance.context.items.some(i=>i.sourceId===id);
  const candidate=readingEntries(life).find(e=>e.id===selected);
  const entry=hasCommunity(life.contentVersion)&&candidate&&(!retained(candidate.id)||briefOnly(life,candidate.id))?undefined:candidate;
  const seen=readIds(life);
  const authorLine=(author:string,role:string,i:number)=>{
    if(!entry)return '';
    if(numbered||entry.id==='goodnight_checksum'||entry.id==='yesterday_debt'||entry.id==='imitation_shell'||entry.id==='lake_wedding_post')return `<h2>${readingHtml(entry.id,author,i)}</h2>`;
    const first=i===0&&['gap_recruitment','gap_public_summary'].includes(entry.id);
    return (first&&author===entry.source?'':`<h2>${readingHtml(entry.id,author)}</h2>`)+
      (first&&role===author?'':`<span>${readingHtml(entry.id,role)}</span>`);
  };
  const entries=entriesInSection(section,life);
  const area=library.sections.find(s=>s.id===section);
  const canRead=newReadingAllowed(life),full=loadPercent(life.mind)>=100;
  const blocked=(id:string)=>!canRead&&!(hasCommunity(life.contentVersion)?retained(id):seen.includes(id));
  const reason=life.state.phase==='ending'?'本次记录已结束，不能再打开新帖子。':pending(life.mind)||life.state.phase==='resolution'?'先确认当前结果，再打开新帖子。':full?'近处已满，整理后才能打开。':'当前场景暂不能打开新帖子。';
  const notice=canRead?'':autoCompressionNotice(life,'reading')||`<aside class="auto-compression-notice" data-reading-blocked><p>${tr(reason)}</p><button class="text-button" ${full&&!pending(life.mind)&&life.state.phase!=='ending'?'data-auto-compression="organize"':'data-view="terminal"'}>${tr(full&&!pending(life.mind)&&life.state.phase!=='ending'?'前往整理区':'回到此刻 →')}</button></aside>`;
  return `<div class="reader-toolbar"><div><p class="eyebrow">PUBLIC DIRECTORY / TEXT CHANNEL</p><span>${tr("公共目录里的一角")}</span></div><div class="reader-controls"><button class="text-button" data-action="reader-size" aria-pressed="${large}">${tr(large?'标准字号':'大字阅读')}</button><button class="text-button" data-view="terminal">${tr("回到此刻 →")}</button></div></div><div class="reader-layout">
  <details class="reader-index" ${entry && window.innerWidth<760?'':'open'}><summary>${tr('转发栏目录 · {count} / {total} 篇',{count:entries.length,total:readingEntries(life).length})}</summary><nav class="reader-sections" aria-label="${tr("转发栏分区")}">${[{id:'all',title:'全部'},...library.sections].map(s=>`<button data-reading-section="${s.id}" aria-pressed="${section===s.id}">${tr(s.title)}<span>${entriesInSection(s.id,life).length}</span></button>`).join('')}</nav><p class="reader-index-note">${tr(area?.description??'一些正在别处发生的生活。')}<br>${tr("切换分区不占用 Context。打开正文才留下一条线索。")}</p><div class="reader-links">${entries.map(e=>pageFor(e.id)?studioLink(life,e,selected,seen,reason):`<button class="reader-link ${e.id===selected?'selected':''}" data-reading="${e.id}" ${blocked(e.id)?'disabled':''}><span>${tr(kind[e.kind])} ${seen.includes(e.id)?tr('· 已打开'):''}</span><strong>${tr(e.title)}</strong><span class="reader-length">${readingSizeLabel(e)}</span><small>${tr(e.excerpt)}</small>${blocked(e.id)?`<span class="reader-blocked-reason">${tr(reason)}</span>`:''}</button>`).join('')}</div></details>
  ${entry&&pageFor(entry.id)?studioArticle(life,entry,bookmarks[entry.id],large,notice,reason):entry?`<article class="reading-article ${large?'large-text':''}" aria-labelledby="reading-title">${notice}<header><p class="eyebrow">${tr(numbered?.board??entry.source)}</p><h1 id="reading-title" tabindex="-1">${tr(entry.title)}</h1><p class="reader-deck">${tr(entry.excerpt)}</p><p class="reader-meta">${readingSizeLabel(entry)} · ${tr(kind[entry.kind])} · ${tr('{count} 段发言',{count:entry.posts.length})} · ${entry.weight} / ${life.mind.instance.context.capacity} Context</p>${bookmarks[entry.id]!==undefined?`<button class="text-button" data-action="reader-resume">${tr("回到上次标记的位置 ↓")}</button>`:''}</header>${entry.id==='push_cat'?interviewBody(life,bookmarks[entry.id]):entry.posts.map((p,i)=>`<section class="reader-post" id="reader-post-${i}">${transcript?'':`<header><div>${authorLine(p.author,p.role,i)}</div><a href="#reader-post-${i}" aria-label="${tr('第 {number} 段',{number:i+1})}">${numbered?tr(p.role):String(i+1).padStart(2,'0')}</a></header>`}<div class="reader-prose">${numbered?numberedBody(entry.id,p.body,i,numbered.floors[i].body):p.body.map(text=>transcript?transcriptLine(entry.id,text):`<p>${readingHtml(entry.id,text)}</p>`).join('')}</div><button class="text-button reader-bookmark" data-bookmark="${i}">${tr(bookmarks[entry.id]===i?'◆ 已标记':'◇ 下次从这里读')}</button></section>`).join('')}<footer class="reader-bottom">${notice}${entry.id==='frame_soup_table'?tableFootnote(life):''}${entry.id==='report_exit_terms'?reportButton(life):''}<p>${tr("这份截页到这里为止。你可以暂时不选一种解释。")}</p><button class="text-button" data-action="reader-index">${tr("换一篇看看")}</button><button class="primary" data-view="terminal">${tr("回到此刻 →")}</button></footer></article>`:`<div class="reader-welcome">${notice}<p class="eyebrow">NO RESPONSE REQUIRED</p><h1 id="reading-title" tabindex="-1">${tr("不必每条都回。")}</h1><p>${tr("一场关于别人的争论，一张没填完的理赔表，还有一些过分完整的故事。")}</p><p>${tr("目录在旁边。可以随便打开一篇，也可以就此离开。")}</p></div>`}</div>`;
}
