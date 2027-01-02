/* icons.js — one stroke icon set, drawn inline so nothing is fetched. */
const P = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', map: 'M9 4 4 6v14l5-2 6 2 5-2V4l-5 2zM9 4v14M15 6v14',
  calendar: 'M5 5h14v15H5zM5 9.5h14M8.5 3v4M15.5 3v4', bag: 'M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0', user: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c1-5 5-6 8-6s7 1 8 6',
  gear: 'M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  back: 'M15 5 8 12l7 7', pause: 'M9 5v14M15 5v14', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', target: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  gift: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9C8 9 6 4 9 4c2 0 3 3 3 5 0-2 1-5 3-5 3 0 1 5-3 5', trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5c0 3 1 4 3 4M16 6h3c0 3-1 4-3 4M12 13v4M8 20h8M10 17h4',
  chart: 'M4 20h16M7 20v-7M12 20V5M17 20v-11', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', check: 'M5 12.5 10 17l9-10', flame: 'M12 3c1 4 6 5 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 2 3 2 3s3-3 2-8z',
  hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.5.4.8 1 .8 1.6h5.4c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3z', shuffle: 'M3 7h4l9 10h5M3 17h4l3-3.3M13.5 10.3 16 7h5M18 4l3 3-3 3M18 14l3 3-3 3',
  freeze: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 6.5l2.5-2M9.5 19.5l2.5-2 2.5 2', extra: 'M12 5v14M5 12h14', bomb: 'M10.5 8a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15 10l3-3M18 7V4M18 7h3', undo: 'M9 6 4 11l5 5M4 11h10a6 6 0 0 1 0 12',
  play: 'M7 5l12 7-12 7z', help: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01',
  match: 'M12 3l5 5-5 5-5-5zM7 13l4 4-4 4-4-4zM17 13l4 4-4 4-4-4z', blocks: 'M4 4h6v6H4zM4 10h6v6H4zM10 10h6v6h-6zM16 16h4v4h-4z', logic: 'M6 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM18 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM6 8v7a3 3 0 0 0 6 0V9a3 3 0 0 1 6 0v7',
  matrix: 'M9 4 7 20M17 4l-2 16M4 9h17M3 15h17', memory: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z', hex: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 8l4 2.2v4L12 16l-4-1.8v-4z',
  shift: 'M19 8A8 8 0 0 0 5 9M5 5v4h4M5 16a8 8 0 0 0 14-1M19 19v-4h-4', laser: 'M3 12h9M12 5l7 7-7 7M12 12h.01M15 4l1-2M19 8l2-1M15 20l1 2'
};
export const icon = (name, cls) => '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + P[name] + '"/></svg>';
