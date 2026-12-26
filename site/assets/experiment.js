export function nearestIndex(trace, time) {
  let lo = 0, hi = trace.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (trace[mid].t < time) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && time - trace[lo - 1].t <= trace[lo].t - time ? lo - 1 : lo;
}

export function overlay(reference, trial) {
  const a = reference.channel, b = trial.channel;
  if (a.quantity !== b.quantity || a.unit !== b.unit) throw new Error('Choose the same quantity and unit.');
  if (a.clock !== b.clock || (a.timestampKind ?? 'source') !== (b.timestampKind ?? 'source')) {
    throw new Error('Choose a matching clock and timestamp kind.');
  }
  const segment = trial.points.filter(s => s.segment === trial.segment);
  if (!segment.some(s => s.t === trial.origin)) throw new Error('Choose a marker in the selected segment.');
  return segment.map(s => ({ ...s, t: reference.origin + (s.t - trial.origin) }));
}
