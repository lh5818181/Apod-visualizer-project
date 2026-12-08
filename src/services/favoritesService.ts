import type { ApodData } from '../types/nasaTypes';

/** Item mínimo salvo nos favoritos (só o necessário para identificar a APOD). */
export interface FavoriteApod {
  date: string;
  title: string;
  url: string;
  media_type: 'image' | 'video';
}

const STORAGE_KEY = 'apod-visualizer:favorites';

/** Carrega os favoritos salvos no navegador. Retorna lista vazia se não houver nada ou se os dados estiverem corrompidos. */
export const loadFavorites = (): FavoriteApod[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FavoriteApod =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as FavoriteApod).date === 'string' &&
        typeof (item as FavoriteApod).title === 'string' &&
        typeof (item as FavoriteApod).url === 'string'
    );
  } catch {
    return [];
  }
};

/** Persiste a lista de favoritos no navegador. */
export const saveFavorites = (favorites: FavoriteApod[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
  } catch (error) {
    console.error('Não foi possível salvar os favoritos:', error);
  }
};

/** Adiciona a APOD aos favoritos se ainda não estiver lá; remove se já estiver. */
export const toggleFavorite = (favorites: FavoriteApod[], apod: ApodData): FavoriteApod[] => {
  const exists = favorites.some((fav) => fav.date === apod.date);
  if (exists) {
    return favorites.filter((fav) => fav.date !== apod.date);
  }
  return [
    ...favorites,
    { date: apod.date, title: apod.title, url: apod.url, media_type: apod.media_type },
  ];
};

/** Verifica se a APOD de uma data já está nos favoritos. */
export const isFavorite = (favorites: FavoriteApod[], date: string): boolean =>
  favorites.some((fav) => fav.date === date);
