// The pendulum model samples at a fixed rate and includes both endpoints.
export function playbackIndex(position: number, extent: number, last: number) {
  if (extent <= 0) return 0;
  return Math.max(0, Math.min(last, Math.round(position / extent * last)));
}
