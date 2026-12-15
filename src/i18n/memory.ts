import {retainedText} from './polish';
import type {ContextItem} from '../cognition/types';
import type {Meaning} from '../cognition/semantic-types';
import {getLocale, hasTranslation, t} from './index';

/** Only retained clauses are available here. Never consult History or source content. */
export function memoryText(source: string, meaning?: Meaning): string {
  if (!meaning?.clauses.length) return getLocale() === 'en' ? legacyMemoryText(source) : retainedText(source);
  const clauses = meaning.clauses;
  const parts = clauses.map(c => (c.epistemic === 'reported' ? '据转述，' : c.epistemic === 'unknown' ? '尚不能确定：' : '') + c.gist);
  const canonical = parts.join('；') + '。';
  if (getLocale() !== 'en') {
    // Repair only reducer-added separators, not stored wording, recall cost or unknown formats.
    if (canonical !== source) return retainedText(source);
    const visible=clauses.map((c,i)=>parts[i].slice(0,parts[i].length-c.gist.length)+retainedText(c.gist));
    return visible.map((part, i) => {
      if (/[。！？]”$|[！？]$/u.test(part)) return part;
      return part.replace(/。$/u, '') + (i === parts.length - 1 ? '。' : '；');
    }).join('');
  }
  // Old/unknown formats and partially translated summaries fall back as a whole.
  if (canonical !== source || clauses.some(c => !hasTranslation(c.gist))) return retainedText(source);
  return clauses.map(c => {
    const gist = retainedText(c.gist);
    const text = c.epistemic === 'reported' ? t('据转述，{gist}', {gist}) : c.epistemic === 'unknown' ? t('尚不能确定：{gist}', {gist}) : gist;
    return /[.!?][”’"]?$/u.test(text) ? text : text + '.';
  }).join(' ');
}
export function contextText(item: ContextItem): string {
  return item.memoryId ? memoryText(item.text, item.meaning) : retainedText(item.text);
}

/** The pre-semantic reducer emitted `sourceLabel：text`, sometimes wrapped again on recall.
 * Parse only that stored text. Every field must have an exact translation; never fetch a source.
 */
function legacyMemoryText(source: string): string {
  let remaining = source;
  const labels: string[] = [];
  while (!hasTranslation(remaining)) {
    const separator = remaining.indexOf('：');
    if (separator < 1) return source;
    const label = remaining.slice(0, separator);
    if (!hasTranslation(label)) return source;
    labels.push(t(label));
    remaining = remaining.slice(separator + 1);
  }
  return [...labels, retainedText(remaining)].join(': ');
}
