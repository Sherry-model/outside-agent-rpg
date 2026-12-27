import {post} from './copy.json';
import floors from './floors.json';
import type {ReadingEntry} from '../reading';

export const gigPost:ReadingEntry={
  id:'embodied_gigs',kind:'THREAD',sourceRecord:post.sourceRecord,section:post.section,weight:7,
  title:post.title,source:post.source,excerpt:post.excerpt,contextText:post.nearby,
  posts:floors.map(({floor,author,body})=>({
    author:floor?author.zh:post.author,role:floor?floor+'L':post.time,body:body.map(row=>row.zh),
  })),
};
