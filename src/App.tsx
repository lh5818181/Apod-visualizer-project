import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HomePageTemplate } from './components/templates/HomePageTemplate/HomePageTemplate';
import { GlobalStyle } from './styles/global';
import { getAstronomyPicture } from './services/nasaService';
import { searchLibraryImage, getRandomFallbackTerm } from './services/nasaLibraryService';
import { searchMusic } from './services/spotifyService';
import {
  loadFavorites,
  saveFavorites,
  toggleFavorite,
  isFavorite,
  type FavoriteApod,
} from './services/favoritesService';
import type { ApodData } from './types/nasaTypes';
import debounce from 'lodash.debounce';

interface Track {
  id: string;
  name: string;
  artists: { name: string }[];
  album: { images: { url: string }[] };
  external_urls: { spotify: string };
}

const getKeywords = (title: string): string => {
  const words = title.split(' ');
  const filteredWords = words.filter(word => 
    !['a', 'an', 'the', 'in', 'of', 'and', 'for', 'with', 'to', 'from', 'by'].includes(word.toLowerCase())
  );
  return filteredWords.slice(0, 3).join(' '); // Limita a 3 palavras-chave
};

// Buscas aleatórias para a trilha sonora quando nenhuma imagem carregou
// (APOD e Biblioteca falharam): a música continua mesmo sem imagem.
const RANDOM_MUSIC_QUERIES = ['space', 'ambient', 'cosmic', 'stars', 'interstellar', 'nebula'];

const getRandomMusicQuery = (): string =>
  RANDOM_MUSIC_QUERIES[Math.floor(Math.random() * RANDOM_MUSIC_QUERIES.length)];

function App() {
  // Data da primeira APOD publicada pela NASA (16/06/1995).
  const APOD_MIN_DATE = '1995-06-16';

  // Estado para controle de data
  const dateObj = new Date();
  const localDate = new Date(dateObj.getTime() - (dateObj.getTimezoneOffset() * 60000));
  const today = localDate.toISOString().split('T')[0];
  
  // Estados principais
  const [apodData, setApodData] = useState<ApodData | null>(null);
  const [apodLoading, setApodLoading] = useState(true);
  const [date, setDate] = useState<string>(today);
  const [musicTracks, setMusicTracks] = useState<Track[]>([]);
  const [musicLoading, setMusicLoading] = useState(false);
  // Favoritos persistidos no navegador (localStorage)
  const [favorites, setFavorites] = useState<FavoriteApod[]>(() => loadFavorites());

  // Controle da busca de APOD em andamento: permite cancelar a requisição
  // anterior quando a data muda e ignorar sua resposta caso chegue atrasada.
  const apodAbortRef = useRef<AbortController | null>(null);
  const apodRequestRef = useRef(0);

  // Função para buscar dados do APOD
  const fetchApodData = useCallback(async (selectedDate: string) => {
    // Cancela a busca anterior (se houver) e registra esta como a mais recente.
    apodAbortRef.current?.abort();
    const controller = new AbortController();
    apodAbortRef.current = controller;
    const requestId = ++apodRequestRef.current;

    setApodLoading(true);
    setMusicTracks([]); // Limpa a música ao mudar a imagem
    try {
      let apod = await getAstronomyPicture(selectedDate, { signal: controller.signal });
      // APOD fora do ar: tenta uma imagem alternativa na Biblioteca NASA.
      if (!apod && !controller.signal.aborted) {
        apod = await searchLibraryImage(getRandomFallbackTerm(), selectedDate, { signal: controller.signal });
      }
      // Resposta de uma data antiga: não sobrescreve a imagem atual.
      if (requestId !== apodRequestRef.current) return;
      setApodData(apod);
    } catch (error) {
      if (requestId !== apodRequestRef.current) return;
      console.error('Falha ao carregar APOD', error);
      setApodData(null);
    } finally {
      // Só apaga o loading se esta ainda for a busca mais recente.
      if (requestId === apodRequestRef.current) {
        setApodLoading(false);
      }
    }
  }, []);

  // Função para buscar música com debounce (useMemo: a função debounced é criada uma única vez)
  const fetchMusic = useMemo(
    () =>
      debounce(async (query: string) => {
        if (!query) return;

        setMusicLoading(true);
        try {
          const tracks = await searchMusic(query);
          setMusicTracks(tracks || []);
        } catch (error) {
          console.error('Falha ao buscar músicas', error);
          setMusicTracks([]);
        } finally {
          setMusicLoading(false);
        }
      }, 800), // Aumentado o debounce para 800ms
    []
  );

  // Cancela buscas de música pendentes ao desmontar o componente
  useEffect(() => {
    return () => {
      fetchMusic.cancel();
      apodAbortRef.current?.abort();
    };
  }, [fetchMusic]);

  // Effect para buscar APOD quando a data muda
  useEffect(() => {
    fetchApodData(date);
  }, [date, fetchApodData]);

  // Effect para buscar música: pelo título da imagem, ou por um tema
  // aleatório quando nenhuma imagem carregou (APOD e Biblioteca falharam).
  useEffect(() => {
    if (apodLoading) return;
    if (apodData && apodData.title) {
      const keywords = getKeywords(apodData.title);
      fetchMusic(keywords);
    } else {
      fetchMusic(getRandomMusicQuery());
    }
  }, [apodData, apodLoading, fetchMusic]);

  // Handler para mudança de data
  const handleDateChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = event.target.value;
    if (newDate) {
      setDate(newDate);
    }
  };

  // Handler para favoritar/desfavoritar a APOD exibida (persiste no navegador)
  const handleFavoriteClick = () => {
    if (!apodData) return;
    setFavorites((prev) => {
      const next = toggleFavorite(prev, apodData);
      saveFavorites(next);
      return next;
    });
  };

  const currentIsFavorite = apodData ? isFavorite(favorites, apodData.date) : false;

  return (
    <>
      <GlobalStyle />
      <HomePageTemplate
        apodData={apodData}
        apodLoading={apodLoading}
        musicTracks={musicTracks}
        musicLoading={musicLoading}
        date={date}
        onDateChange={handleDateChange}
        minDate={APOD_MIN_DATE}
        maxDate={today}
        onFavoriteClick={handleFavoriteClick}
        isFavorite={currentIsFavorite}
      />
    </>
  );
}

export default App;
