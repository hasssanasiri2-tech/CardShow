import { sampleMode, samplePage, sampleSeason, sampleDetails } from "./samples";
const TMDB_API_ROOT = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_ROOT = 'https://image.tmdb.org/t/p';

export type TmdbTvSummary = {
  id: number;
  name: string;
  original_name?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  vote_average: number;
  genre_ids: number[];
  first_air_date: string;
};

export type TmdbEpisode = {
  air_date: string | null;
  runtime: number | null;
  id: number;
  name: string;
  episode_number: number;
  season_number: number;
  still_path: string | null;
  overview: string;
};

export type TmdbCastMember = {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
};

export type TmdbCrewMember = {
  id: number;
  name: string;
  profile_path: string | null;
  department: string;
  job: string;
};

export type TmdbVideo = {
  id: string;
  iso_639_1: string;
  key: string;
  name: string;
  official: boolean;
  published_at: string;
  site: string;
  type: string;
};

export type TmdbShowDetails = {
  id: number;
  backdrop_path: string | null;
  first_air_date: string;
  genres: { id: number; name: string }[];
  name: string;
  original_name?: string;
  number_of_episodes: number;
  number_of_seasons: number;
  overview: string;
  poster_path: string | null;
  seasons: { id: number; name: string; season_number: number; episode_count: number }[];
  vote_average: number;
  created_by: { id: number; name: string; profile_path: string | null }[];
  original_language: string;
  production_companies: {
    id: number;
    logo_path: string | null;
    name: string;
    origin_country: string;
  }[];
  alternative_titles?: {
    results: { iso_3166_1: string; title: string; type: string }[];
  };
  translations?: {
    translations: {
      iso_3166_1: string;
      iso_639_1: string;
      name: string;
      data: { name?: string };
    }[];
  };
};

type TmdbCredits = {
  cast: TmdbCastMember[];
  crew: TmdbCrewMember[];
};

type TmdbSeason = {
  episodes: TmdbEpisode[];
};

type TmdbVideos = {
  results: TmdbVideo[];
};

export type TmdbLogo = {
  aspect_ratio: number;
  file_path: string;
  iso_639_1: string | null;
  vote_average: number;
};

type TmdbImages = {
  logos: TmdbLogo[];
};

export type TmdbTvExternalIds = {
  imdb_id: string | null;
};

export type TmdbPersonExternalIds = {
  imdb_id: string | null;
};

export type TmdbWatchProvider = {
  display_priority: number;
  logo_path: string;
  provider_id: number;
  provider_name: string;
};

type TmdbWatchProviderRegion = {
  ads?: TmdbWatchProvider[];
  buy?: TmdbWatchProvider[];
  flatrate?: TmdbWatchProvider[];
  free?: TmdbWatchProvider[];
  link: string;
  rent?: TmdbWatchProvider[];
};

export type TmdbWatchProviders = {
  results: Record<string, TmdbWatchProviderRegion>;
};

type TmdbTvPage = {
  page: number;
  results: TmdbTvSummary[];
  total_pages: number;
  total_results: number;
};

function apiKey() {
  return process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();
}

async function tmdbFetch<T>(path: string): Promise<T | null> {
  const key = apiKey();
  if (!key) return null;

  try {
    const url = new URL(`${TMDB_API_ROOT}${path}`);
    url.searchParams.set('api_key', key);
    url.searchParams.set('language', 'en-US');
    const response = await fetch(url.toString());
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

const ENGLISH_TITLE_REGIONS = ['US', 'GB', 'CA', 'AU', 'NZ', 'IE'];
const NON_ENGLISH_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Arabic}\p{Script=Cyrillic}]/u;

export function getDisplaySeriesTitle(
  name: string | null | undefined,
  originalName: string | null | undefined,
  englishTranslationName?: string,
  alternatives: { iso_3166_1: string; title: string }[] = [],
) {
  const localized = name?.trim() ?? '';
  const original = originalName?.trim() ?? '';
  const localizedIsOriginal =
    Boolean(localized && original) &&
    localized.localeCompare(original, undefined, { sensitivity: 'base' }) === 0;

  if (localized && (!localizedIsOriginal || !NON_ENGLISH_SCRIPT.test(localized))) {
    return localized;
  }

  const translated = englishTranslationName?.trim() ?? '';
  if (translated && !NON_ENGLISH_SCRIPT.test(translated)) return translated;

  const alternative = ENGLISH_TITLE_REGIONS
    .map((region) =>
      alternatives.find(
        (item) =>
          item.iso_3166_1 === region &&
          item.title?.trim() &&
          !NON_ENGLISH_SCRIPT.test(item.title),
      ),
    )
    .find(Boolean)?.title?.trim();

  return alternative || original || localized;
}

function logTitleVerification(
  id: number,
  originalTitle: string | undefined,
  englishTmdbTitle: string,
  displayedTitle: string,
) {
  console.info('[CardShow title verification]', {
    'TMDB ID': id,
    'Original title': originalTitle ?? '',
    'English TMDB title': englishTmdbTitle,
    'Displayed title': displayedTitle,
  });
}

async function getEnglishTvIdentity(id: number) {
  return tmdbFetch<TmdbShowDetails>(
    `/tv/${id}?append_to_response=translations,alternative_titles`,
  );
}

export async function normalizeEnglishTvShows(shows: TmdbTvSummary[]) {
  return Promise.all(
    shows.map(async (show) => {
      const details = await getEnglishTvIdentity(show.id);
      const englishTranslation = details?.translations?.translations.find(
        (translation) => translation.iso_639_1 === 'en',
      )?.data.name;
      const englishTmdbTitle = details?.name ?? show.name;
      const originalTitle = details?.original_name ?? show.original_name;
      const displayedTitle = getDisplaySeriesTitle(
        englishTmdbTitle,
        originalTitle,
        englishTranslation,
        details?.alternative_titles?.results,
      );
      logTitleVerification(
        show.id,
        originalTitle,
        englishTmdbTitle,
        displayedTitle,
      );
      return {
        ...show,
        original_name: originalTitle,
        name: displayedTitle,
      };
    }),
  );
}

async function normalizeEnglishTvPage(page: TmdbTvPage | null) {
  if (!page) return null;
  return { ...page, results: await normalizeEnglishTvShows(page.results) };
}

export function isTmdbId(id: string) {
  return /^\d+$/.test(id);
}

export function tmdbImage(path: string | null | undefined, size = 'w780') {
  return path ? `${TMDB_IMAGE_ROOT}/${size}${path}` : null;
}

export async function getTvShowDetails(id: string) {
  if (sampleMode) return sampleDetails(id);
  if (!isTmdbId(id)) return Promise.resolve(null);
  const details = await tmdbFetch<TmdbShowDetails>(
    `/tv/${id}?append_to_response=translations,alternative_titles`,
  );
  if (!details) return null;
  const displayedTitle = getDisplaySeriesTitle(
    details.name,
    details.original_name,
    details.translations?.translations.find(
      (translation) => translation.iso_639_1 === 'en',
    )?.data.name,
    details.alternative_titles?.results,
  );
  logTitleVerification(
    Number(id),
    details.original_name,
    details.name,
    displayedTitle,
  );
  return {
    ...details,
    name: displayedTitle,
  };
}

export function getTvShowCredits(id: string) {
  if (!isTmdbId(id)) return Promise.resolve(null);
  return tmdbFetch<TmdbCredits>(`/tv/${id}/credits`);
}

export function getTvEpisodeCredits(id: string, season: number, episode: number) {
  if (!isTmdbId(id) || season < 1 || episode < 1) return Promise.resolve(null);
  return tmdbFetch<TmdbCredits>(
    `/tv/${id}/season/${season}/episode/${episode}/credits`,
  );
}

export function getTvShowVideos(id: string, originalLanguage?: string) {
  if (!isTmdbId(id)) return Promise.resolve(null);
  const languages = Array.from(
    new Set(['en', originalLanguage, 'null'].filter(Boolean)),
  ).join(',');
  return tmdbFetch<TmdbVideos>(
    `/tv/${id}/videos?include_video_language=${encodeURIComponent(languages)}`,
  );
}

export function getTvShowImages(id: string, originalLanguage?: string) {
  if (!isTmdbId(id)) return Promise.resolve(null);
  const languages = Array.from(
    new Set(['en', originalLanguage, 'null'].filter(Boolean)),
  ).join(',');
  return tmdbFetch<TmdbImages>(
    `/tv/${id}/images?include_image_language=${encodeURIComponent(languages)}`,
  );
}

export function getTvShowExternalIds(id: string) {
  if (!isTmdbId(id)) return Promise.resolve(null);
  return tmdbFetch<TmdbTvExternalIds>(`/tv/${id}/external_ids`);
}

export function getTvShowWatchProviders(id: string) {
  if (!isTmdbId(id)) return Promise.resolve(null);
  return tmdbFetch<TmdbWatchProviders>(`/tv/${id}/watch/providers`);
}

export function selectPrimaryWatchProvider(
  providers: TmdbWatchProviders | null,
  region: string | null,
) {
  if (!providers || !region) return null;
  const availability = providers.results[region.toUpperCase()];
  if (!availability) return null;

  const streaming = [
    ...(availability.flatrate ?? []),
    ...(availability.free ?? []),
    ...(availability.ads ?? []),
  ];
  const candidates = streaming.length
    ? streaming
    : [...(availability.buy ?? []), ...(availability.rent ?? [])];
  const unique = Array.from(
    new Map(candidates.map((provider) => [provider.provider_id, provider])).values(),
  );
  const preferredNames = [
    ['netflix'],
    ['apple tv plus', 'apple tv+'],
    ['prime video', 'amazon prime video'],
    ['disney plus', 'disney+'],
    ['max'],
    ['hulu'],
    ['paramount plus', 'paramount+'],
    ['peacock'],
  ];
  const priority = (provider: TmdbWatchProvider) => {
    const name = provider.provider_name.toLowerCase();
    const preferredIndex = preferredNames.findIndex((aliases) =>
      aliases.some(
        (alias) =>
          name === alias ||
          name.startsWith(`${alias} `) ||
          name.endsWith(` ${alias}`),
      ),
    );
    return preferredIndex < 0 ? preferredNames.length : preferredIndex;
  };

  return (
    unique.sort(
      (left, right) =>
        priority(left) - priority(right) ||
        left.display_priority - right.display_priority,
    )[0] ?? null
  );
}

export function getPersonExternalIds(id: number) {
  return tmdbFetch<TmdbPersonExternalIds>(`/person/${id}/external_ids`);
}

export function selectOfficialTrailer(
  videos: TmdbVideo[],
  originalLanguage?: string,
) {
  const youtube = videos.filter((video) => video.site === 'YouTube');
  const languageRank = (video: TmdbVideo, originalLanguage?: string) =>
    video.iso_639_1 === 'en' ? 0 : video.iso_639_1 === originalLanguage ? 1 : 2;
  const choose = (
    predicate: (video: TmdbVideo) => boolean,
    originalLanguage?: string,
  ) =>
    youtube
      .filter(predicate)
      .sort((left, right) => languageRank(left, originalLanguage) - languageRank(right, originalLanguage))[0];

  return (
    choose((video) => video.type === 'Trailer' && video.official, originalLanguage) ??
    choose((video) => video.type === 'Trailer', originalLanguage) ??
    choose((video) => video.type === 'Teaser' && video.official, originalLanguage) ??
    choose((video) => video.type === 'Teaser', originalLanguage) ??
    choose((video) => video.type === 'Clip' && video.official, originalLanguage) ??
    choose((video) => video.official, originalLanguage) ??
    null
  );
}

export function selectTvLogo(logos: TmdbLogo[], originalLanguage?: string) {
  const bestInLanguage = (language: string | null) =>
    logos
      .filter((logo) => logo.iso_639_1 === language)
      .sort((left, right) => right.vote_average - left.vote_average)[0];
  return (
    bestInLanguage('en') ??
    (originalLanguage ? bestInLanguage(originalLanguage) : null) ??
    bestInLanguage(null) ??
    [...logos].sort((left, right) => right.vote_average - left.vote_average)[0] ??
    null
  );
}

export function getTvSeason(id: string, season: number) {
  if (sampleMode) return Promise.resolve(sampleSeason(id, season));
  if (!isTmdbId(id)) return Promise.resolve(null);
  return tmdbFetch<TmdbSeason>(`/tv/${id}/season/${season}`);
}

export async function searchTv(query: string, page = 1) {
  if (sampleMode) return samplePage(query.trim());
  const normalized = query.trim();
  if (!normalized) return Promise.resolve<TmdbTvPage | null>(null);
  return normalizeEnglishTvPage(await tmdbFetch<TmdbTvPage>(
    `/search/tv?query=${encodeURIComponent(normalized)}&page=${page}&include_adult=false`,
  ));
}

export async function getTrendingTv() {
  if (sampleMode) return samplePage();
  return normalizeEnglishTvPage(await tmdbFetch<TmdbTvPage>('/trending/tv/week'));
}

export async function getPopularTv(page = 1) {
  return normalizeEnglishTvPage(await tmdbFetch<TmdbTvPage>(`/tv/popular?page=${page}`));
}

export async function getLatestTv() {
  const latest = await tmdbFetch<TmdbShowDetails>(
    '/tv/latest?append_to_response=translations,alternative_titles',
  );
  if (!latest) return null;
  const displayedTitle = getDisplaySeriesTitle(
    latest.name,
    latest.original_name,
    latest.translations?.translations.find(
      (translation) => translation.iso_639_1 === 'en',
    )?.data.name,
    latest.alternative_titles?.results,
  );
  logTitleVerification(
    latest.id,
    latest.original_name,
    latest.name,
    displayedTitle,
  );
  return {
    ...latest,
    name: displayedTitle,
  };
}
