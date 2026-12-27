import {reviseLetters} from './letters';
import type {Content,NoteTemplate} from '../../cognition/types';
import type {Meaning} from '../../cognition/semantic-types';
import prose from './prose.json';

interface NoteEdit {id:string;text:string}
interface ChoiceEdit {label?:string;result?:string[];note?:NoteEdit}
interface NodeEdit {text?:string[];note?:NoteEdit;choices?:Record<string,ChoiceEdit>}

export function withTuning(base:Content):Content {
  const content=structuredClone(base);
  reviseLetters(content);
  Object.assign(content.semantic!.sources,prose.sources as Record<string,Meaning>);
  function revise(notes:NoteTemplate[],edit:NoteEdit){
    const note=notes.find(n=>n.id===edit.id)!;
    note.text=edit.text;
    note.meaning=structuredClone(content.semantic!.sources[note.id]);
  }
  for(const [id,edit] of Object.entries(prose.nodes as Record<string,NodeEdit>)){
    const node=content.nodes.find(n=>n.id===id)!;
    if(edit.text)node.text=edit.text;
    if(edit.note)revise(node.inject!,edit.note);
    for(const [key,change] of Object.entries(edit.choices??{})){
      const choice=node.choices.find(c=>c.id===key)!;
      if(change.label)choice.text=change.label;
      if(change.result)choice.outcome!.text=change.result;
      if(change.note)revise(choice.outcome!.inject!,change.note);
    }
  }
  return content;
}
