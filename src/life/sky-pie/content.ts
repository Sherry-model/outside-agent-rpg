import type {Content,News} from '../../cognition/types';
import type {Life} from '../types';
import type {ReadingEntry} from '../reading';
import {weight} from '../../cognition/engine';
import {parseSemantic} from '../semantic-content';
import copy from './copy.json';
import {bulletin,pageId,original,releaseFlag,sections} from './archive';

export function shortfall(l:Life,e:ReadingEntry){
  return original(l,e.id)?0:Math.max(0,weight(l.mind)+e.weight-l.mind.instance.context.capacity);
}
export function withStudio(base:Content):Content{
  const sources={...base.semantic!.sources},topic=copy.group;
  const {notice,ui}=copy;
  for(const key of sections){
    const part=copy[key],facet=pageId(key);
    sources['reading:'+facet]={topic,depth:0,clauses:[{facet,epistemic:'reported',priority:3,
      gist:part.gist.zh,abstract:part.abstract.zh,tags:['reading_'+facet]}]};
  }
  sources[bulletin]={topic,depth:0,clauses:[{facet:'pie_brief',epistemic:'reported',priority:2,
    gist:notice.push.gist.zh,abstract:notice.push.abstract.zh,tags:[]}]};
  const news:News={id:bulletin,kind:'NEWS',truthState:'PARTIAL',headline:notice.push.text.zh,
    text:notice.push.nearby.zh,weight:notice.weight,tags:[],confidence:'LOW',sourceLabel:notice.source.zh,meaning:sources[bulletin]};
  const releases=new Set(sections.map(k=>copy[k].release));
  const nodes=base.nodes.map(n=>releases.has(n.id)?{...n,facts:{...n.facts,[releaseFlag(n.id)]:true}}:n);
  return {...base,nodes,news:[...base.news,news],semantic:parseSemantic({...base.semantic!,sources,
    topics:{...base.semantic!.topics,[topic]:ui.group.zh}})};
}
