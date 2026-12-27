import type {ContextItem,Memory,State} from '../../cognition/types';
import {preview,study} from './copy.json';

const jump=preview.gist.split('。')[0]+'。';
const source=study.failure.gist.split('。')[1]+'。';
// Only the visible words of an original or recalled account can identify the film.
// In particular a tag, provenance, the new thumbnail or a belief alone cannot.
export function filmEvidence(text:string,body:Memory['body'],original=false){
  if(!body||body.depth!==0)return;
  const has=(detail:string)=>text.includes(detail)&&
    (original||body.clauses.some(c=>c.gist.includes(detail)&&text.includes(c.gist)));
  if(!has(jump))return;
  if(has(source))return 'source';
  if(has(original?study.fumble.nearby:study.fumble.gist))return 'belief';
  return 'jump';
}
export const visibleFilm=(item:ContextItem)=>filmEvidence(item.text,item.meaning,!item.memoryId);
export function comparison(state:State){
  const seen=state.instance.context.items.map(visibleFilm);
  return seen.includes('source')?'source':seen.includes('belief')?'belief':'jump';
}
export function onlyTopic(s:State){
  const thin=(text:string)=>text.includes(preview.abstract);
  return s.instance.context.items.some(i=>thin(i.text))||s.instance.memories.some(m=>thin(m.text));
}
