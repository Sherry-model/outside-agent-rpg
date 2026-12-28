import type {ContextItem} from '../../cognition/types';
import type {Meaning} from '../../cognition/semantic-types';
import {t} from '../../i18n';
import {memoryText} from '../../i18n/memory';
import {outcomes,followup,withoutDetail} from './copy.json';

const answers=[followup.reply,followup.check,withoutDetail.reply];
const entries=[...Object.values(outcomes),...answers];
// A summary may quote its own gist, never the scene behind it.
export function bootReflection(item:ContextItem){
  if(item.memoryId)return;
  const part=entries.find(p=>p.nearby===item.text);
  if(part)return t(part.reflection);
}
export function hasAnswer(text:string){
  return answers.some(part=>text===part.nearby||text.includes(part.gist));
}
export function earlierQuestion(text:string){
  return text===outcomes.failure.nearby||text.includes(outcomes.failure.gist);
}
// A pinned first impression and its later answer can end up in one summary.
// Retain the other clauses, without treating the old question as the last word.
export function afterReply(text:string,body?:Meaning){
  if(!body||body.depth!==0||!text.includes(outcomes.failure.gist))return;
  const clauses=body.clauses.filter(c=>c.gist!==outcomes.failure.gist);
  if(clauses.length===body.clauses.length||!clauses.length||!clauses.every(c=>text.includes(c.gist)))return;
  const remaining=text.replace(outcomes.failure.gist+'；','').replace('；'+outcomes.failure.gist,'');
  return {text:remaining,facets:clauses.map(c=>c.facet),render:()=>memoryText(remaining,{...body,clauses})};
}
