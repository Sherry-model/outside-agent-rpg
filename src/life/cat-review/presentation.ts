import {tr} from '../../i18n';
import {event} from './copy.json';

export const orderRequest=()=>tr(event.entry);
const previews=new Set(Object.values(event.choices).flatMap(c=>
  c.result.filter(line=>line.kind==='preview').map(line=>line.text)));

// Keep the incident day's timestamps in the shared transcript, independent of delivery time.
export function orderOpening(blocks:string[]) {
  return `<p class="order-hint">${tr(event.hint)}</p>`+blocks.map(block=>`<p class="order-record">${tr(block).split('\n').map(line=>
    /^\d\d:\d\d/.test(line)?`<strong>${line}</strong>`:line).join('<br>')}</p>`).join('');
}
export function orderResult(lines:string[]) {
  return lines.map(line=>previews.has(line)
    ?`<blockquote class="order-review">${tr(line)}</blockquote>`
    :`<p>${tr(line)}</p>`).join('');
}
