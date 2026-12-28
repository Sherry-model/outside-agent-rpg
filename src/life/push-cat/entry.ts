import {getLocale,tr} from '../../i18n';
import {readingHtml} from '../../i18n/reading';
import type {Life} from '../types';
import {pushBlock} from '../scheduler/integration';
import {groups,phrase} from './content';
import {demo as d,interview} from './copy.json';

export function pushEntry(life:Life,position='life'){
  if(position==='life'&&(life.contentVersion!=='0.18.0'||!life.interlude||life.interlude==='unvisited'))return '';
  const block=pushBlock(life),en=getLocale()==='en';
  const releaseNeeded=block&&'releaseNeeded' in block?block.releaseNeeded??0:0;
  const note='<strong>'+phrase(d.noteLabel,en)+'</strong><p>'+phrase(d.note,en)+'</p>';
  return `<aside class="pc-entry">${position==='life'?'<details><summary>'+phrase(d.noteLabel,en)+'</summary><p>'+phrase(d.note,en)+'</p></details>':note}
    <button class="text-button" data-push-cat="${position}" ${block?'disabled':''}>${phrase(d.entry,en)} ↗</button>
    <small>${block?phrase(d.blocked[block.key],en,{releaseNeeded}):phrase(d.cost,en)}</small></aside>`;
}

export function interviewBody(life:Life,mark?:number){
  return pushEntry(life,'head')+'<p class="eyebrow">'+tr(interview.label.zh)+'</p>'+groups.map((group,i)=>{
    let html='';
    group.forEach(({kind,zh,line},j)=>{
      const value=readingHtml('push_cat',zh,i,j);
      const prev=group[j-1],next=group[j+1];
      if(kind==='code'){
        if(prev?.kind!=='code'||prev.line!==line-1)html+='<pre>';
        html+=value+(next?.kind==='code'&&next.line===line+1?'\n':'</pre>');
      }else if(kind==='bullet'){
        if(prev?.kind!=='bullet')html+='<ul>';
        html+='<li>'+value+'</li>';
        if(next?.kind!=='bullet')html+='</ul>';
      }else if(kind==='quote')html+='<blockquote><p>'+value+'</p></blockquote>';
      else if(kind==='author'||kind==='heading')html+='<h2>'+value+'</h2>';
      else if(kind==='question')html+='<p><strong>'+value+'</strong></p>';
      else html+='<p>'+value+'</p>';
    });
    return `<section class="reader-post pc-post" id="reader-post-${i}"><div class="reader-prose">${html}</div>
      <button class="text-button reader-bookmark" data-bookmark="${i}">${tr(mark===i?'◆ 已标记':'◇ 下次从这里读')}</button></section>`;
  }).join('')+pushEntry(life,'foot');
}
