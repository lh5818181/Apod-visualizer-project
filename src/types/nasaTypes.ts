export interface ApodData {
  date: string;
  explanation: string;
  hdurl?: string;
  media_type: 'image' | 'video';
  service_version?: string;
  title: string;
  url: string;
  copyright?: string;
  /** Origem da imagem: 'apod' (foto do dia) ou 'library' (Biblioteca NASA, fallback). */
  source?: 'apod' | 'library';
}