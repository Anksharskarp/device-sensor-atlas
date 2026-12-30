import { icon } from './icons.mjs';

export function transport(id, label) {
  return `<div class="transport" role="group" aria-label="Playback">
    <button id="previous-sample" aria-label="Previous sample" disabled>${icon('rewind')}</button>
    <button id="${id}" class="roll-play" aria-label="${label}" disabled>${icon('play')}${icon('pause')}</button>
    <button id="next-sample" aria-label="Next sample" disabled>${icon('forward')}</button>
    <span id="sample-status" role="status"></span>
  </div>`;
}

export const turnButton = `<button id="turn" disabled>${icon('turn')}<span>Next turning point</span></button>`;
