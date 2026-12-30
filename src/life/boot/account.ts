import type {ContextItem} from '../../cognition/types';
import {t} from '../../i18n';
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
export const unansweredGist=outcomes.failure.gist;
