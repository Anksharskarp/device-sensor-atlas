import { analyzeInterval, integrateInterval, measureInterval, measurePeriod, measurePulses } from './core/index.js';
import { format } from './scope.js';

export function report(method, samples, channel, a, b, level, polarity) {
  const { segment } = a;
  const { unit } = channel;
  const info = measureInterval(samples, segment, a.t, b.t);
  const rows = [['Cursor A', a.t, 's'], ['Cursor B', b.t, 's'], ['Elapsed', info.coveredSeconds, 's']];
  const guides = [];
  let note = '';
  if (method === 'Statistics' || method === 'Linear fit') {
    const { fit, standardDeviation, rms } = analyzeInterval(samples, segment, a.t, b.t);
    if (method === 'Statistics') {
      rows.push(['Minimum', info.min, unit], ['Maximum', info.max, unit], ['Sample mean', info.sampleMean, unit],
        ['Sample SD', standardDeviation, unit], ['RMS', rms, unit]);
    } else {
      rows.push(['Slope', fit?.slope, unit + ' per s'], ['Intercept', fit?.intercept, unit], ['R²', fit?.rSquared]);
      if (fit) guides.push([a, b].map(({ t }) => ({ t, value: fit.intercept + fit.slope * t })));
      note = !fit ? 'Select two or more distinct times.' :
        'Least squares against source time. Each sample has equal weight.' + (fit.rSquared === null ? ' R² is undefined for a constant signal.' : '');
    }
  } else if (method === 'Integral') {
    const watts = channel.quantity === 'power' && unit === 'W';
    const integral = integrateInterval(samples, segment, a.t, b.t, { interpolation: 'linear' });
    rows.push(watts ? ['Energy', integral && integral.area / 3600, 'Wh'] : ['Integral', integral?.area, unit + '·s'],
      ['Time mean', integral?.timeMean, unit], ['Coverage', integral?.coveredSeconds, 's']);
    note = 'Linear interpolation between consecutive samples in this segment.';
  } else if (method === 'Timing gate') {
    if (!Number.isFinite(level)) return { rows, guides, note: 'Enter a finite threshold in ' + unit + '.' };
    const pulses = measurePulses(samples, { segment, level, polarity });
    rows.push(['Complete pulses', pulses.length], ['First pulse', pulses[0]?.durationSeconds, 's'],
      ['Total duration', pulses.reduce((total, p) => total + p.durationSeconds, 0), 's']);
    guides.push([a, b].map(({ t }) => ({ t, value: level })));
    note = 'Linear crossing times at ' + level + ' ' + unit + '. ' + pulses.slice(0, 8)
      .map(p => format(p.enter) + ' to ' + format(p.exit) + ' s').join(', ') + (pulses.length > 8 ? ' (first eight shown)' : '');
  } else {
    const period = measurePeriod(samples, { segment });
    if (period) rows.push(['Period', period.periodSeconds, 's'], ['Frequency', period.frequencyHz, 'Hz'], ['Cycles', period.cycles]);
    else rows.push(['Minimum', info.min, unit], ['Maximum', info.max, unit], ['Sample mean', info.sampleMean, unit]);
  }
  return { rows, guides, note };
}
