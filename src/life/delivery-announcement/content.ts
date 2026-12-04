import {parseSemantic} from '../semantic-content';
import type {Content,Node,NoteTemplate} from '../../cognition/types';
import type {SemanticContent} from '../../cognition/semantic-types';
import scene from './event.json';
import meanings from './semantic.json';

export function withDeliveryAnnouncement(base:Content):Content {
  const semantic=parseSemantic({...base.semantic!,
    topics:{...base.semantic!.topics,...meanings.topics},
    sources:{...base.semantic!.sources,...meanings.sources as SemanticContent['sources']},
  });
  const node=structuredClone(scene) as Node;
  const annotate=(note:NoteTemplate)=>({...note,meaning:semantic.sources[note.id]});
  node.inject=node.inject!.map(annotate);
  for(const choice of node.choices){
    const outcome=choice.outcome!;
    if(outcome.inject)outcome.inject=outcome.inject.map(annotate);
  }
  return {...base,nodes:[...base.nodes,node],semantic};
}
