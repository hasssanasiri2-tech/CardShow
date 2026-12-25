import type { TmdbShowDetails, TmdbTvSummary } from './tmdb';

export const sampleMode = !process.env.EXPO_PUBLIC_TMDB_API_KEY?.trim();

function series(
  id: number,
  name: string,
  date: string,
  count: number,
  overview: string,
  poster: string,
): TmdbShowDetails & TmdbTvSummary {
  return {
    id,
    name,
    overview,
    first_air_date: date,
    number_of_episodes: count,
    number_of_seasons: 1,
    poster_path: poster,
    backdrop_path: null,
    genres: [],
    genre_ids: [],
    vote_average: 0,
    created_by: [],
    production_companies: [],
    original_language: 'en',
    seasons: [{ id, name: 'Season 1', season_number: 1, episode_count: count }],
  };
}

const catalog = [
  series(
    87108,
    'Chernobyl',
    '2019-05-06',
    5,
    'Scientists and workers confront the aftermath of the 1986 nuclear disaster.',
    '/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg',
  ),
  series(
    87739,
    'The Queen’s Gambit',
    '2020-10-23',
    7,
    'A young chess player takes on the world’s best.',
    '/zU0htwkhNvBQdVSIKB9s6hgVeFK.jpg',
  ),
  series(
    42009,
    'Black Mirror',
    '2011-12-04',
    3,
    'Technology changes everyday life in unexpected ways. Season one sample.',
    '/5UaYsGZOFhjFDwQh6GuLjjA1WlF.jpg',
  ),
];

export function samplePage(query = '') {
  const clean = (s: string) => s.toLowerCase().replace(/['’]/g, '');
  const results = catalog.filter((item) =>
    clean(item.name).includes(clean(query)),
  );
  return { page: 1, results, total_pages: 1, total_results: results.length };
}

export function sampleDetails(id: string) {
  return catalog.find((item) => String(item.id) === id) ?? null;
}

export function sampleSeason(id: string, season: number) {
  const show = sampleDetails(id);
  if (!show || season !== 1) return null;
  return {
    episodes: Array.from({ length: show.number_of_episodes }, (_, i) => ({
      id: show.id * 100 + i,
      season_number: season,
      episode_number: i + 1,
      name: 'Episode ' + (i + 1),
      runtime: null,
      air_date: null,
      still_path: null,
      overview: '',
    })),
  };
}
