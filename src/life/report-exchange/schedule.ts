import type {SchedulerManifest} from '../scheduler/types';

export function addReportPromises(manifest: SchedulerManifest) {
  function reply(choices: string[], node: string, title: string, hours: number) {
    for (const id of choices) manifest.promises[id] = [{
      id:node, eventId:node, fallbackEventId:node, title, afterHours:hours, afterScenes:0,
      role:'branch', mode:'choice', channels:['public','mail'], entryWeight:2,
    }];
  }
  reply(['report_send','report_ask'], 'report_reader', '个人回邮口的答复', 24);
  reply(['report_margin'], 'report_margin_letter', '寄回来的页边', 168);
  reply(['report_notebook'], 'report_notebook_letter', '私人本子的空行', 168);
  reply(['report_postcard'], 'report_postcard_letter', '没有报表的明信片', 168);
  reply(['report_margin_photo','report_notebook_photo','report_postcard_photo'], 'report_lunch', '折尺寄来的午饭照片', 24);
}
