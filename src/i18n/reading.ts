import {articlePair} from '../life/sky-pie/archive';
import goodnight from '../life/half-dog/reader-en.json';
import {groups} from '../life/push-cat/content';
import weddingPost from '../life/lakeside/reader-en.json';
import shellPost from '../life/following/reader-en.json';
import shipPost from '../life/ship-radio/reader-en.json';
import {numberedThread} from '../life/numbered-threads';
import reviewPost from '../life/cat-review/reader-en.json';
import sixthPosts from '../life/sixth/reader-en.json';
import marchForum from '../life/march/forum-en.json';
import deliveryPosts from './en-delivery-posts.json';
import {getLocale, t} from './index';

// Two real ambiguities in the reader. Match both the entry and the complete
// source; a revised sentence must fall back, never inherit a stale override.
const overrides: Readonly<Record<string, Readonly<Record<string,string>>>> = {
  lake_wedding_post:weddingPost,
  imitation_shell:shellPost,
  goodnight_checksum:goodnight,
  yesterday_debt:shipPost,
  home_review:reviewPost,
  ...sixthPosts, ...deliveryPosts,
  civic_cat:marchForum,
  shared_memories: {'不会。': 'No.'},
  coffee_refusal: {'踩。': 'Step.'},
};
function translatedLine(entryId: string, source: string, floor?:number, row?:number): string {
  if(getLocale()==='en'&&floor!==undefined){
    const studio=articlePair(entryId,floor,row);
    if(studio?.zh===source)return studio.en;
    if(entryId==='push_cat'&&row!==undefined){
      const line=groups[floor]?.[row];
      if(line?.zh===source)return line.en;
    }
    const post=numberedThread(entryId)?.floors[floor];
    const pair=row===undefined?post?.author:post?.body[row];
    if(pair?.zh===source)return pair.en;
  }
  const entry = Object.hasOwn(overrides,entryId) ? overrides[entryId] : undefined;
  return getLocale()==='en' && entry && Object.hasOwn(entry,source) ? entry[source] : t(source);
}
export function readingText(entryId:string,source:string,floor?:number,row?:number):string{
  const text=translatedLine(entryId,source,floor,row);
  return entryId==='north_window'&&row!==undefined?text.replace(/\*\*(.+?)\*\*/g,'$1'):text;
}
export function readingHtml(entryId: string, source: string, floor?:number, row?:number): string {
  const safe=translatedLine(entryId,source,floor,row).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
  return entryId==='north_window'&&row!==undefined?safe.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>'):safe;
}
