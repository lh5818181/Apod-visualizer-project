import axios from 'axios';
import type { ApodData } from '../types/nasaTypes';
import { isRetryableError, sleep } from './httpUtils';

// Biblioteca de Imagens da NASA: outro endereço da NASA, sem chave.
// Serve como alternativa quando o APOD (api.nasa.gov) está fora do ar.
const LIBRARY_BASE_URL = 'https://images-api.nasa.gov/search';

// Tempo máximo de espera por tentativa e número de tentativas.
const REQUEST_TIMEOUT_MS = 10000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [1000, 2000];

// Termos espaciais para buscar uma imagem alternativa quando o APOD falha.
const FALLBACK_TERMS = ['nebula', 'galaxy', 'moon', 'mars', 'earth', 'aurora', 'star cluster', 'astronaut'];

export const getRandomFallbackTerm = (): string =>
  FALLBACK_TERMS[Math.floor(Math.random() * FALLBACK_TERMS.length)];

interface LibraryLink {
  href: string;
  rel?: string;
  render?: string;
}

interface LibraryItem {
  data?: Array<{
    title?: string;
    description?: string;
    date_created?: string;
    nasa_id?: string;
  }>;
  links?: LibraryLink[];
}

interface LibrarySearchResponse {
  collection?: {
    items?: LibraryItem[];
  };
}

/** Prefere a maior prévia disponível (~large.jpg), depois ~medium.jpg e ~small.jpg. */
const pickImageUrl = (links?: LibraryLink[]): string | null => {
  if (!links || links.length === 0) return null;
  const bySize = (suffix: string) => links.find((link) => link.href.includes(suffix));
  return (
    bySize('~large.jpg')?.href ??
    bySize('~medium.jpg')?.href ??
    bySize('~small.jpg')?.href ??
    links.find((link) => link.render === 'image')?.href ??
    null
  );
};

/**
 * Busca uma imagem espacial na Biblioteca da NASA e mapeia para o formato APOD.
 * @param query Termo da busca (ex.: 'nebula').
 * @param date Data selecionada no site — usada só para exibição, já que a
 * imagem da biblioteca não é a foto daquele dia.
 * @returns Dados da imagem no formato APOD, com source 'library', ou null em caso de erro.
 */
export const searchLibraryImage = async (
  query: string,
  date: string,
  options?: { signal?: AbortSignal }
): Promise<ApodData | null> => {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await axios.get<LibrarySearchResponse>(LIBRARY_BASE_URL, {
        params: { q: query, media_type: 'image', page_size: 10 },
        signal: options?.signal,
        timeout: REQUEST_TIMEOUT_MS,
      });
      const items = response.data.collection?.items ?? [];
      const usable = items.filter((item) => pickImageUrl(item.links));
      if (usable.length === 0) return null;
      const item = usable[Math.floor(Math.random() * usable.length)];
      if (!item) return null;
      const meta = item.data?.[0];
      const imageUrl = pickImageUrl(item.links);
      if (!meta || !imageUrl) return null;
      return {
        date,
        title: meta.title ?? 'Imagem da Biblioteca NASA',
        explanation: meta.description ?? '',
        url: imageUrl,
        hdurl: imageUrl,
        media_type: 'image',
        service_version: 'v1',
        source: 'library',
      };
    } catch (error) {
      const aborted = options?.signal?.aborted;
      const lastAttempt = attempt === MAX_ATTEMPTS;
      if (aborted || lastAttempt || !isRetryableError(error)) {
        console.error('Erro ao buscar imagem na Biblioteca NASA:', error);
        return null;
      }
      console.warn(
        `Tentativa ${attempt} de buscar imagem na Biblioteca NASA falhou; tentando de novo...`,
        error
      );
      await sleep(RETRY_DELAYS_MS[attempt - 1] ?? 2000);
    }
  }
  return null;
};
