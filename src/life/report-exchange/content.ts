import type {Content, Node, News, NoteTemplate} from '../../cognition/types';
import type {SemanticContent} from '../../cognition/semantic-types';
import {parseSemantic} from '../semantic-content';
import events from './events.json';
import bulletins from './news.json';
import meanings from './semantic.json';

export function withReportExchange(content: Content): Content {
  const semantic = content.semantic!;
  content.semantic = parseSemantic({...semantic, topics: {...semantic.topics, ...meanings.topics},
    sources: {...semantic.sources, ...meanings.sources as SemanticContent['sources']}});
  const annotate = (note: NoteTemplate) => ({...note, meaning: structuredClone(content.semantic!.sources[note.id])});
  for (const node of structuredClone(events) as Node[]) {
    node.inject = node.inject!.map(annotate);
    for (const choice of node.choices) choice.outcome!.inject = choice.outcome!.inject!.map(annotate);
    content.nodes.push(node);
  }
  for (const news of bulletins as News[]) content.news.push({...news, ...annotate(news)});
  return content;
}
