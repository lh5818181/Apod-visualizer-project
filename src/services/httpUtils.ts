import axios from 'axios';

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Erros que valem uma nova tentativa: falha de rede/timeout, 429 e 5xx
 * (ex.: 503). Erros 4xx (ex.: 400/403) não são tentados de novo.
 * Requisição cancelada também não.
 */
export const isRetryableError = (error: unknown): boolean => {
  if (!axios.isAxiosError(error)) return false;
  if (error.code === 'ERR_CANCELED') return false;
  if (!error.response) return true; // erro de rede ou timeout
  const status = error.response.status;
  return status === 429 || status >= 500;
};
