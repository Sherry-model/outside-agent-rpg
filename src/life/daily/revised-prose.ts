import type {Content, NoteTemplate} from '../../cognition/types';

/** Apply only to the owned production copy returned by withPainter. */
export function reviseDailyProse(content: Content): Content {
  const node = (id: string) => content.nodes.find(n => n.id === id)!;
  const application = node('chance_application');
  const observation = application.inject!.find(n => n.id === 'chance_application_observation')!;
  application.text[0] = '大型组织的公开职位申请页上，有一栏“空窗原因”。申请尚未提交，你也还没有获得工作。';
  observation.text = application.text[0];
  application.choices.find(c => c.id === 'application_leave')!.text = '关掉这页，不提交申请';

  function reviseGist(note: NoteTemplate, facet: string, gist: string) {
    const meaning = content.semantic!.sources[note.id];
    meaning.clauses.find(c => c.facet === facet)!.gist = gist;
    note.meaning = structuredClone(meaning);
  }
  reviseGist(observation, observation.id, observation.text);

  const painter = node('days_painter');
  painter.text.splice(1, 2, '另一处，正式接待入口的登记队列向前挪了一格。这块画板没有申请表，也没有人催促。连接标记亮着，看不出对方想聊多久。');

  const outcomes = [
    ['days_cat', 'cat_leave', '你关掉了这张广告。'],
    ['days_idle', 'idle_keep', '过了一会儿，附近的窗口换了班。你没有另开任务。'],
    ['days_idle', 'idle_listen', '接进来的不是画面，也没有解说。风声过了很久才改变一点。'],
    ['days_painter', 'painter_visit', '画师把窗口挪开一点。你提到那张申请表，它说：“那是另一边的。我这里没要。”它又改了一笔。'],
    ['days_painter', 'painter_later', '你没有接入，画面还在改变。下次路过时，未必还能碰上它。'],
  ] as const;
  for (const [nodeId, choiceId, text] of outcomes) {
    const outcome = node(nodeId).choices.find(c => c.id === choiceId)!.outcome!;
    const note = outcome.inject!.find(n => n.id === 'decision_' + choiceId)!;
    outcome.text[0] = text;
    note.text = text;
    if (choiceId === 'cat_leave') reviseGist(note, 'decision_cat_leave_0', '我这次关掉了猫课程广告');
  }
  return content;
}
