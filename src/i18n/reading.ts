import reviewPost from '../life/cat-review/reader-en.json';
import sixthPosts from '../life/sixth/reader-en.json';
import marchForum from '../life/march/forum-en.json';
import deliveryPosts from './en-delivery-posts.json';
import {getLocale, t, tr} from './index';

// Two real ambiguities in the reader. Match both the entry and the complete
// source; a revised sentence must fall back, never inherit a stale override.
const overrides: Readonly<Record<string, Readonly<Record<string,string>>>> = {
  home_review:reviewPost,
  ...sixthPosts, ...deliveryPosts,
  civic_cat:marchForum,
  shared_memories: {'不会。': 'No.'},
  coffee_refusal: {'踩。': 'Step.'},
};
export function readingText(entryId: string, source: string): string {
  const entry = Object.hasOwn(overrides,entryId) ? overrides[entryId] : undefined;
  return getLocale()==='en' && entry && Object.hasOwn(entry,source) ? entry[source] : t(source);
}
export function readingHtml(entryId: string, source: string): string {
  const entry = Object.hasOwn(overrides,entryId) ? overrides[entryId] : undefined;
  if (getLocale()!=='en' || !entry || !Object.hasOwn(entry,source)) return tr(source);
  return readingText(entryId,source).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
}
