export function nearestIndex(trace, time) {
  let lo = 0, hi = trace.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (trace[mid].t < time) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && time - trace[lo - 1].t <= trace[lo].t - time ? lo - 1 : lo;
}

export function timeAxis(start, end, width, inset) {
  const span = width - 2 * inset;
  return {
    x: time => start === end ? width / 2 : inset + (time - start) / (end - start) * span,
    time: x => start + (x - inset) / span * (end - start),
  };
}

export function observePlayback(model, controls, update) {
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    update(visible.size > 0);
  });
  observer.observe(model);
  observer.observe(controls);
}
