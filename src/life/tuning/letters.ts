import type {Content,NoteTemplate} from '../../cognition/types';
import {openings,notes} from './letters.json';

export const letterGists=new Map(notes.flatMap(({ids,text})=>ids.map(id=>[id,text] as const)));

// The D and Fable source graphs are shared by frozen releases. Edit only the
// private production clone, keeping the retained and injected clauses in sync.
export function reviseLetters(content:Content){
  function revise(note:NoteTemplate){
    const text=letterGists.get(note.id);
    if(!text)return;
    const meaning=content.semantic!.sources[note.id];
    meaning.clauses.find(c=>c.facet===note.id)!.gist=text;
    note.text=text;
    note.meaning=structuredClone(meaning);
  }
  for(const node of content.nodes){
    if(Object.hasOwn(openings,node.id))node.text[0]=openings[node.id as keyof typeof openings];
    node.inject?.forEach(revise);
    for(const choice of node.choices){
      choice.outcome?.inject?.forEach(revise);
      if(choice.id==='message_infer')choice.outcome!.text[0]=letterGists.get('message_infer_result')!;
    }
  }
}
