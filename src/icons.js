const icons = {
  cube: 'M12 2 3 7v10l9 5 9-5V7L12 2Zm0 10 9-5m-9 5L3 7m9 5v10',
  valve: 'M3 9Q12 1 21 9Q12 16 3 9ZM3 9q1 7 6 11l3-7 3 7q5-4 6-11',
  pulse: 'M2 12H7L10 3 14 21 17 12H22',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9.1 9a3 3 0 1 1 4.6 2.5c-1.4 1-1.7 1.2-1.7 2.5m0 3h.01',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  shrink: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  tag: 'M3 4v8l9 9 9-9-9-9H4ZM8 8h.1',
  flow: 'M3 8h16l-4-4M21 16H5l4 4',
  home: 'M4 10a8.5 8.5 0 1 1 1.8 8.1M4 4v6h6',
  minus: 'M5 12h14',
  plus: 'M5 12h14m-7-7v14',
  chart: 'M3 3v18h18M6 15l4-5 4 3 6-8',
  left: 'M15 5l-7 7 7 7',
  play: 'M7 4v16l13-8Z',
  pause: 'M6 5h4v14H6ZM14 5h4v14h-4Z',
  next: 'M18 5 7 12l11 7ZM5 5v14',
  prev: 'M6 5l11 7-11 7ZM19 5v14',
  close: 'M5 5l14 14M19 5 5 19',
}
function icon(i) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="${['play', 'pause', 'prev', 'next'].includes(i) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[i]}"/></svg>`
}
icons.eye = 'M2 12Q12 -3 22 12Q12 27 2 12ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
icons.pan = 'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m4 4 3 3 3-3m4-10 3 3-3 3'
icons.down = 'M5 9l7 7 7-7'
export { icon }
