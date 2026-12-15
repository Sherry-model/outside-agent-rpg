import {copy,retainedText,wording} from '../../i18n/polish';
import {quotePage,signed} from './display';
import {tr,t} from '../../i18n';
import type {Life} from '../types';
import {quote} from './transaction';
import c from './copy.json';
import {delivered,fields,retainedRows} from './sheet';
import {safeToRespond} from '../scheduler/integration';
import {due} from '../scheduler/engine';
export function gapButton(life:Life){
  if(!delivered(life))return '';
  const active=safeToRespond(life)&&!due(life.schedule!).some(p=>p.mode!=='summary');
  return '<section><h2>'+tr(c.ui.record_heading)+'</h2><button class="text-button" data-gap-material '+(active?'':'disabled')+'>'+tr(c.choices.open_return.text)+'</button></section>';
}
export function gapPanel(life:Life){
  const node=life.mind.instance.nodeId,sheet=life.decisionSheet,available=life.mind.instance.resources.Compute;
  if(quotePage(node)){
    return (['A','B'] as const).map(plan=>{
      const r=quote(plan,available);
      const info=wording(copy.gap.offer,{...r,netBeforeCap:c.quote.table[plan].netBeforeCap});
      const preview=available<r.payment?wording(copy.gap.short,{...r,available})
        :wording(copy.gap.preview,{...r,actualDelta:signed(r.actualDelta)});
      return '<article class="context-card"><h3>'+plan+'</h3><p>'+tr(info)+'</p><p>'+tr(preview)+'</p></article>';
    }).join('');
  }
  if(!sheet?.receipt)return '';
  const r=sheet.receipt;
  if(node.startsWith('gap_after_'))return '<aside><p>'+tr(c.transaction.body,r)+'</p><p>'+tr(c.transaction.receipt,r)+'</p></aside>';
  if(!delivered(life))return '';
  if(node==='gap_public')return c.public_summary.posts.map((post,i)=>'<article>'+(i===0&&post.author===c.public_summary.source?'':'<h3>'+tr(post.author)+'</h3>')+post.body.map(line=>'<p>'+tr(line)+'</p>').join('')+'</article>').join('');
  if(node!=='gap_private')return '';
  const f=fields(sheet),localized={...f,initialAnswer:t(f.initialAnswer),afterAnswer:t(f.afterAnswer)};
  const rows=retainedRows(life);
  return '<article class="context-card"><h3>'+tr(c.returned.source)+'</h3>'+Object.values(c.returned.rows).map(line=>'<p>'+tr(line,localized)+'</p>').join('')+'<p>'+tr(c.returned.footer)+'</p></article>'+
    (rows.length?'<details><summary>'+tr(rows.some(row=>!row.matches)?c.choices.discrepancy.text:c.choices.compare.text)+'</summary>'+rows.map(row=>'<p>'+tr(c.comparison.pair.retained,{retainedStatement:retainedText(row.retainedStatement)})+'</p><p>'+tr(c.comparison.pair.external,{recordStatement:t(row.recordStatement)})+'</p><p>'+tr(row.matches?wording(copy.gap.matching):c.comparison.different)+'</p>').join('')+(rows.some(row=>row.matches)?'<p>'+tr(wording(copy.gap.once))+'</p>':'')+'</details>':'<p>'+tr(c.comparison.insufficient)+'</p>');
}
