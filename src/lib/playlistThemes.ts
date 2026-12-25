export type PlaylistThemeId = 'classic' | 'blush' | 'cloud' | 'olive' | 'lilac';

export interface PlaylistThemeDefinition {
  id: PlaylistThemeId;
  label: string;
  caption: string;
  imageUrl?: string;
  imagePosition?: string;
  isDark: boolean;
}

export const PLAYLIST_THEME_STORAGE_KEY = 'sweetener_playlist_theme';

export const PLAYLIST_THEMES: PlaylistThemeDefinition[] = [
  {
    id: 'classic',
    label: 'classic',
    caption: 'quiet white & ink',
    imageUrl: '/assets/aistudio/___80__ddde9f50.jpeg',
    imagePosition: 'center 38%',
    isDark: false,
  },
  {
    id: 'blush',
    label: 'pillow pink',
    caption: 'soft blush satin & ivory cream',
    imageUrl: '/assets/aistudio/____d41a2994.jpeg',
    imagePosition: 'center 28%',
    isDark: false,
  },
  {
    id: 'cloud',
    label: 'cloud mist',
    caption: 'airy sky haze & frosted slate',
    imageUrl: '/assets/aistudio/___2__e565e167.jpeg',
    imagePosition: 'center 42%',
    isDark: false,
  },
  {
    id: 'olive',
    label: 'midnight film',
    caption: 'smoked olive & champagne sparkle',
    imageUrl: '/assets/aistudio/ariana_grande__5__3bc2c4fe.jpeg',
    imagePosition: 'center 35%',
    isDark: true,
  },
  {
    id: 'lilac',
    label: 'lavender flash',
    caption: 'obsidian plum & soft lilac glow',
    imageUrl: '/assets/aistudio/___372830b8.jpeg',
    imagePosition: 'center 32%',
    isDark: true,
  },
];

const VALID_THEME_IDS = new Set<string>(PLAYLIST_THEMES.map((t) => t.id));

export function isPlaylistThemeId(value: unknown): value is PlaylistThemeId {
  return typeof value === 'string' && VALID_THEME_IDS.has(value);
}

export function getPlaylistTheme(id: PlaylistThemeId): PlaylistThemeDefinition {
  return PLAYLIST_THEMES.find((t) => t.id === id) || PLAYLIST_THEMES[0];
}

export function loadSavedPlaylistTheme(): PlaylistThemeId {
  try {
    const raw = window.localStorage.getItem(PLAYLIST_THEME_STORAGE_KEY);
    if (isPlaylistThemeId(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'classic';
}

export function savePlaylistTheme(id: PlaylistThemeId): void {
  try {
    window.localStorage.setItem(PLAYLIST_THEME_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}
