export function nearestIndex(trace, time) {
  let lo = 0, hi = trace.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (trace[mid].t < time) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && time - trace[lo - 1].t <= trace[lo].t - time ? lo - 1 : lo;
}
