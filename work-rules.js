// 화면이나 통신에 의존하지 않는 표시 규칙. 날짜는 YYYY-MM-DD 기준.
export function studentQueue(dated, undated, checks, since, until) {
  const pending = item => item.task_id && !checks.has(item.task_id);
  const rows = dated.filter(r => pending(r) && r.event_date >= since && r.event_date <= until)
    .concat(undated.filter(pending));
  return { rows, ids: new Set(rows.map(r => r.task_id)) };
}

export function workSummary(labels, counts, states) {
  const keys = Object.keys(labels);
  const unknown = keys.filter(k => !Number.isSafeInteger(counts[k]) || counts[k] < 0);
  const total = unknown.length ? null : keys.reduce((n,k) => n + counts[k], 0);
  const messages = [];
  for (const state of ['조회 실패', '자료 없음', '미조회', '조회 중']) {
    const names = unknown.filter(k => (states[k] || '미조회') === state).map(k => labels[k]);
    if (names.length) messages.push(state + ': ' + names.join(', '));
  }
  return { total, message: messages.join(' · '), pending: unknown.some(k => states[k] === '조회 중'),
    incomplete: unknown.some(k => states[k] !== '조회 중') };
}
