import axios from 'axios';
import type { ApodData } from '../types/nasaTypes';
import { isRetryableError, sleep } from './httpUtils';

// LÊ A CHAVE DO ARQUIVO .env
const NASA_API_KEY = import.meta.env.VITE_NASA_API_KEY; 
const BASE_URL = 'https://api.nasa.gov/planetary/apod';

// Tempo máximo de espera por tentativa e número de tentativas.
// A API da NASA às vezes responde 503 (fora do ar); nesses casos vale
// tentar de novo em vez de mostrar o erro de imediato.
const REQUEST_TIMEOUT_MS = 10000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [1000, 2000];

/**
 * Busca a Imagem Astronômica do Dia (APOD) para uma data específica.
 * @param date Data no formato 'YYYY-MM-DD'.
 * @returns Dados da APOD ou null em caso de erro.
 */
export const getAstronomyPicture = async (
  date: string,
  options?: { signal?: AbortSignal }
): Promise<ApodData | null> => {
  // Adiciona uma verificação de segurança, caso a chave não tenha sido configurada
  if (!NASA_API_KEY) {
    console.error("ERRO: A chave da NASA (VITE_NASA_API_KEY) não está configurada!");
    return null;
  }
  
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await axios.get<ApodData>(BASE_URL, {
        params: {
          api_key: NASA_API_KEY,
          date: date,
        },
        signal: options?.signal,
        timeout: REQUEST_TIMEOUT_MS,
      });
      return { ...response.data, source: 'apod' };
    } catch (error) {
      const aborted = options?.signal?.aborted;
      const lastAttempt = attempt === MAX_ATTEMPTS;
      if (aborted || lastAttempt || !isRetryableError(error)) {
        console.error("Erro ao buscar a foto da NASA:", error);
        return null;
      }
      console.warn(
        `Tentativa ${attempt} de buscar a foto da NASA falhou; tentando de novo...`,
        error
      );
      await sleep(RETRY_DELAYS_MS[attempt - 1] ?? 2000);
    }
  }
  return null;
};