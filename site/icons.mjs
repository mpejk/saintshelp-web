const i = (d) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icons = {
  search: i('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
  themes: i('<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4.5 5v3M3 6.5h3M4.5 10.5v3M3 12h3M4.5 16v3M3 17.5h3"/>'),
  library: i('<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.7c3.5-.3 6.5.2 8.5 1.7 2-1.5 5-2 8.5-1.7V4.8C17 4.5 14 5 12 6.5zM12 6.5v13.7"/>'),
  saved: i('<path d="M6 3.8h12.5v16.4H6zM9 3.8v16.4M12 8.5h3.8M12 12h3.8"/>'),
  save: i('<path d="M6.5 4h11v16.5L12 16.5l-5.5 4z"/>'),
  theme: i('<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor"/>'),
  copy: i('<rect x="8.5" y="8.5" width="11" height="11.5" rx="1.5"/><path d="M15.5 5.5v-.5A1.5 1.5 0 0 0 14 3.5H6A1.5 1.5 0 0 0 4.5 5v9A1.5 1.5 0 0 0 6 15.5"/>'),
  share: i('<path d="M12 15V3.5M8 7l4-3.5L16 7M6.5 11H5v9.5h14V11h-1.5"/>'),
  listen: i('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'),
  bin: i('<path d="M4.5 6.5h15M9.5 6.5V4.2h5v2.3M6.5 6.5l.9 13.3h9.2l.9-13.3M10.3 10v6.5M13.7 10v6.5"/>'),
  close: i('<path d="m6 6 12 12M18 6 6 18"/>'),
};
