import {SaveError} from './saves';
import {t} from '../i18n';
import {escapeHtml as esc} from '../cognition/help-ui';

export function saveErrorText(error:unknown):string {
 if(error instanceof SaveError && error.kind==='incompatible')return t('这份存档无法在当前版本打开。');
 return error instanceof Error?t(error.message):t('存档校验未通过：格式或字段无效。');
}
export function saveErrorView(error:unknown):string {
 return error?`<div class="save-error" role="alert"><p>${esc(saveErrorText(error))}</p></div>`:'';
}
