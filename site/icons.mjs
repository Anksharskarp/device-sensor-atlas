const paths = {
  workspace: 'M3 12h4l3-8 4 16 3-8h4',
  library: 'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  experiments: 'M9 3h6m-5 0v6l-6 10q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  import: 'M4 15v4q0 1 1 1h14q1 0 1-1v-4M12 15V3m-5 5 5-5 5 5',
  export: 'M4 15v4q0 1 1 1h14q1 0 1-1v-4M12 3v12m-5-5 5 5 5-5',
  save: 'M4 3h12l5 5v12q0 1-1 1H4q-1 0-1-1V4q0-1 1-1zM8 3v6h8V3M7 21v-7h10v7',
  plus: 'M12 4v16M4 12h16',
  close: 'M6 6l12 12M6 18 18 6',
  down: 'M6 9l6 6 6-6',
  external: 'M5 19 19 5M6 5h13v13',
  graph: 'M3 3v18h18M6 14l4-5 4 3 6-7',
  table: 'M3 4h18v16H3zM3 10h18M3 15h18M10 4v16',
  notes: 'M5 3h14v13l-5 5H5zM14 21v-5h5M9 8h6M9 12h4',
  compare: 'M3 8c7-15 11 19 18 4M3 15C10 30 14-4 21 7',
  cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
  reset: 'M4 11a8 8 0 1 1 2 7M4 5v6h6',
  expand: 'M4 10V4h6M14 4h6v6M4 14v6h6M20 14v6h-6',
  zoom: 'M16 16l5 5M6 10h8m-4 4V6M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  fit: 'M4 5v14M20 5v14M7 12h10m-3-3 3 3-3 3M10 9l-3 3 3 3',
  marker: 'M5 21V4q3-2 8 0 4 2 7 0v10q-3 2-7 0-5-2-8 0',
  cursor: 'M6 3v18M18 3v18M3 6h6M15 6h6',
  play: 'M6 4l13 8-13 8z',
  pause: 'M5 4h4v16H5zM15 4h4v16h-4z',
  rewind: 'M5 5v14M18 5 8 12l10 7z',
  stop: 'M5 5h14v14H5z',
  sensor: 'M9 9h6v6H9zM5 5h14v14H5zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
};

export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
