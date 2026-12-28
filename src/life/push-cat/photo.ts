import {getLocale} from '../../i18n';
import type {Life} from '../types';
import {demo} from './copy.json';
import {photoId,photoNote,phrase} from './content';
import {replayPhoto} from './rules';

// Only an original still in Nearby can request its verified board. Never
// reconstruct one from a recalled summary, a reading, or a past action alone.
export function retainedPhoto(life:Life){
  const item=life.mind.instance.context.items.find(i=>!i.memoryId&&i.sourceId===photoId);
  if(!item)return;
  const index=Number(item.historyId.slice('life-'.length));
  const command=life.commands[index-1];
  if(item.historyId!=='life-'+index||command?.type!=='keep-cat-photo')return;
  const board=replayPhoto(command.proof),note=photoNote(board);
  if(item.id===note.id+'-'+index&&item.text===note.text)return {id:item.id,board};
}
export function photoLink(life:Life){
  const photo=retainedPhoto(life);
  if(photo)return {id:photo.id,label:phrase(demo.photo.view,getLocale()==='en')};
}
