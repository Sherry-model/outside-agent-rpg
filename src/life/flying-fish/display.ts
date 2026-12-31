import {getLocale,tr} from '../../i18n';
import {cards,sign} from './copy.json';

// The dark word is on the other end in English. Keep its place as the fitter removes FISH.
function shop(after:boolean){
  const en=getLocale()==='en';
  const dark=en?'GRILL':sign.full.slice(0,1);
  const removed=tr(sign.removed);
  const light=tr(sign.left)+(after?'':(en?' ':'')+removed);
  const unlit='<span>'+dark+'</span>';
  return `<div class="fish-sign" role="img" aria-label="${tr(after?sign.afterAlt:sign.beforeAlt)}">
    ${en?'':unlit}<strong>${light}</strong>${after?'<span class="fish-space">'+removed+'</span>':''}${en?unlit:''}</div>`;
}
export function fishLines(blocks:string[]){
  return blocks.map(block=>{
    const card=block===cards.first.nearby?cards.first:block===cards.second.nearby?cards.second:null;
    if(card)return `<blockquote class="fish-card"><small>${tr(card.date)}</small><p><strong>${tr(card.author)}</strong>　${tr(card.text)}</p></blockquote>`;
    return block.split('\n').map(line=>line===sign.lit||line===sign.left?shop(line===sign.left):'<p>'+tr(line)+'</p>').join('');
  }).join('');
}
