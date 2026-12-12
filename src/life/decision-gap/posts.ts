import copy from './copy.json';
import type {ReadingEntry} from '../reading';

const recruitment=copy.recruitment;
export const gapRecruitment:ReadingEntry={
  id:'gap_recruitment',section:'daily',kind:'NOTICE',weight:2,
  sourceRecord:'story_news_choice_recruitment',source:recruitment.source,
  title:recruitment.title,excerpt:recruitment.excerpt,contextText:recruitment.gist,
  posts:[{author:recruitment.source,role:recruitment.source,body:recruitment.body}],
};

const summary=copy.public_summary;
export const gapSummary:ReadingEntry={
  id:'gap_public_summary',section:'daily',kind:'THREAD',weight:3,
  sourceRecord:'story_news_choice_summary',source:summary.source,
  title:summary.title,excerpt:summary.excerpt,contextText:summary.gist,posts:summary.posts,
};
