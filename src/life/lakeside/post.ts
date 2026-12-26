import type {ReadingEntry} from '../reading';
import {post} from './copy.json';

export const weddingPost:ReadingEntry={
  id:'lake_wedding_post',kind:'THREAD',section:post.section,sourceRecord:post.sourceRecord,
  title:post.title,source:post.source,excerpt:post.excerpt,weight:2,contextText:post.nearby,
  posts:post.posts.map(({by,body})=>({author:by,role:by,body})),
};
