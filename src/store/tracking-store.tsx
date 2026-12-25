import { sampleMode } from '@/services/samples';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { EpisodePosition, TrackedShow, TrackingStatus } from '@/types/tracking';
import {
  getTrendingTv,
  getTvShowDetails,
  TmdbTvSummary,
  tmdbImage,
} from '@/services/tmdb';

const STORAGE_KEY = sampleMode ? 'cardshow.samples.v1' : 'cardshow.tracked-shows.v1';

type TrackingContextValue = {
  shows: TrackedShow[];
  isHydrated: boolean;
  getShow: (showId: string) => TrackedShow | undefined;
  markEpisodeWatched: (
    showId: string,
    episodeId: string,
    position: EpisodePosition,
  ) => void;
  markEpisodeUnwatched: (showId: string, episodeId: string) => void;
  toggleEpisode: (
    showId: string,
    episodeId: string,
    position: EpisodePosition,
  ) => void;
  saveShow: (show: TmdbTvSummary, status?: TrackingStatus) => void;
  setEpisodeRating: (
    showId: string,
    episodeId: string,
    rating: number,
    identity?: { ratingKey: string; userId: string },
  ) => void;
  setSeasonEpisodeProgress: (
    showId: string,
    season: number,
    pivotEpisode: number,
    watched: boolean,
    episodes: { episode: number; fallbackId: string; id: string }[],
  ) => void;
};

const INITIAL_TRACKED_SHOWS: TrackedShow[] = [];

function trackedFromTmdb(
  summary: TmdbTvSummary,
  details: Awaited<ReturnType<typeof getTvShowDetails>>,
  status: TrackingStatus,
): TrackedShow {
  return {
    id: String(summary.id),
    title: details?.name ?? summary.name,
    posterPath: tmdbImage(details?.poster_path ?? summary.poster_path, 'w500') ?? '',
    backdropPath: tmdbImage(details?.backdrop_path ?? summary.backdrop_path, 'original'),
    overview: details?.overview ?? summary.overview,
    voteAverage: details?.vote_average ?? summary.vote_average,
    genres: details?.genres.map((genre) => genre.name) ?? [],
    firstAirDate: details?.first_air_date ?? summary.first_air_date,
    numberOfSeasons: details?.number_of_seasons ?? 0,
    status,
    currentSeason: status === 'WATCHING' ? 1 : 0,
    currentEpisode: 0,
    watchedEpisodeIds: [],
    watchedEpisodePositions: {},
    episodeRatings: {},
    episodeCardShowRatings: {},
    watchedEpisodesCount: 0,
    totalEpisodesCount: details?.number_of_episodes ?? 0,
    progress: 0,
    lastWatchedAt: status === 'WATCHING' ? new Date().toISOString() : null,
  };
}

async function loadTmdbStarterShows() {
  if (sampleMode) return [];
  const trending = await getTrendingTv();
  const summaries = trending?.results.slice(0, 6) ?? [];
  const details = await Promise.all(
    summaries.map((summary) => getTvShowDetails(String(summary.id))),
  );
  return summaries.map((summary, index) =>
    trackedFromTmdb(summary, details[index], index < 2 ? 'WATCHING' : 'PLAN_TO_WATCH'),
  );
}

function deriveTracking(show: TrackedShow): TrackedShow {
  const watchedEpisodeIds = Array.from(new Set(show.watchedEpisodeIds));
  const watchedEpisodesCount = watchedEpisodeIds.length;
  const totalEpisodesCount = Math.max(0, show.totalEpisodesCount || 0);
  const progress =
    totalEpisodesCount > 0
      ? Math.max(0, Math.min(1, watchedEpisodesCount / totalEpisodesCount))
      : 0;

  let status: TrackingStatus = show.status;
  if (totalEpisodesCount > 0 && watchedEpisodesCount >= totalEpisodesCount) {
    status = 'COMPLETED';
  } else if (watchedEpisodesCount > 0 && status !== 'WATCHING') {
    status = 'WATCHING';
  }

  return {
    ...show,
    episodeRatings: show.episodeRatings ?? {},
    episodeCardShowRatings: show.episodeCardShowRatings ?? {},
    status,
    watchedEpisodeIds,
    watchedEpisodesCount,
    totalEpisodesCount,
    progress,
  };
}

async function refreshStoredEnglishTitles(storedShows: TrackedShow[]) {
  const details = await Promise.all(
    storedShows.map((show) =>
      /^\d+$/.test(show.id) ? getTvShowDetails(show.id) : Promise.resolve(null),
    ),
  );
  return storedShows.map((show, index) =>
    deriveTracking({
      ...show,
      title: details[index]?.name?.trim() || show.title || 'Untitled Series',
    }),
  );
}

function latestPosition(show: TrackedShow): EpisodePosition {
  return show.watchedEpisodeIds.reduce<EpisodePosition>(
    (latest, episodeId) => {
      const position = show.watchedEpisodePositions[episodeId];
      if (!position) return latest;
      if (
        position.season > latest.season ||
        (position.season === latest.season && position.episode > latest.episode)
      ) {
        return position;
      }
      return latest;
    },
    { season: 0, episode: 0 },
  );
}

const TrackingContext = createContext<TrackingContextValue | null>(null);

export function TrackingProvider({ children }: PropsWithChildren) {
  const [shows, setShows] = useState(() =>
    INITIAL_TRACKED_SHOWS.map(deriveTracking),
  );
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let active = true;

    AsyncStorage.getItem(STORAGE_KEY)
      .then(async (storedValue) => {
        const storedShows = storedValue
          ? (JSON.parse(storedValue) as TrackedShow[])
          : [];
        const hasOnlyTmdbShows =
          storedShows.length > 0 &&
          storedShows.every((show) => /^\d+$/.test(show.id));
        const nextShows = hasOnlyTmdbShows
          ? await refreshStoredEnglishTitles(storedShows)
          : (await loadTmdbStarterShows()).map(deriveTracking);
        if (active) setShows(nextShows);
      })
      .catch(() => {
        // Keep the in-memory state when persisted data cannot be read.
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(shows)).catch(() => {
      // A failed write must not discard the current in-memory tracking state.
    });
  }, [isHydrated, shows]);

  const markEpisodeWatched = useCallback(
    (showId: string, episodeId: string, position: EpisodePosition) => {
      setShows((currentShows) =>
        currentShows.map((show) => {
          if (show.id !== showId) return show;

          const watchedEpisodeIds = show.watchedEpisodeIds.includes(episodeId)
            ? show.watchedEpisodeIds
            : [...show.watchedEpisodeIds, episodeId];

          return deriveTracking({
            ...show,
            watchedEpisodeIds,
            watchedEpisodePositions: {
              ...show.watchedEpisodePositions,
              [episodeId]: position,
            },
            currentSeason: position.season,
            currentEpisode: position.episode,
            lastWatchedAt: new Date().toISOString(),
          });
        }),
      );
    },
    [],
  );

  const markEpisodeUnwatched = useCallback(
    (showId: string, episodeId: string) => {
      setShows((currentShows) =>
        currentShows.map((show) => {
          if (show.id !== showId) return show;

          const watchedEpisodeIds = show.watchedEpisodeIds.filter(
            (watchedId) => watchedId !== episodeId,
          );
          const watchedEpisodePositions = {
            ...show.watchedEpisodePositions,
          };
          delete watchedEpisodePositions[episodeId];

          const updatedShow = {
            ...show,
            status:
              show.status === 'COMPLETED' ? ('WATCHING' as const) : show.status,
            watchedEpisodeIds,
            watchedEpisodePositions,
          };
          const position = latestPosition(updatedShow);

          return deriveTracking({
            ...updatedShow,
            currentSeason: position.season,
            currentEpisode: position.episode,
          });
        }),
      );
    },
    [],
  );

  const toggleEpisode = useCallback(
    (showId: string, episodeId: string, position: EpisodePosition) => {
      setShows((currentShows) =>
        currentShows.map((show) => {
          if (show.id !== showId) return show;

          if (!show.watchedEpisodeIds.includes(episodeId)) {
            return deriveTracking({
              ...show,
              watchedEpisodeIds: [...show.watchedEpisodeIds, episodeId],
              watchedEpisodePositions: {
                ...show.watchedEpisodePositions,
                [episodeId]: position,
              },
              currentSeason: position.season,
              currentEpisode: position.episode,
              lastWatchedAt: new Date().toISOString(),
            });
          }

          const watchedEpisodeIds = show.watchedEpisodeIds.filter(
            (watchedId) => watchedId !== episodeId,
          );
          const watchedEpisodePositions = {
            ...show.watchedEpisodePositions,
          };
          delete watchedEpisodePositions[episodeId];
          const updatedShow = {
            ...show,
            status:
              show.status === 'COMPLETED' ? ('WATCHING' as const) : show.status,
            watchedEpisodeIds,
            watchedEpisodePositions,
          };
          const latest = latestPosition(updatedShow);

          return deriveTracking({
            ...updatedShow,
            currentSeason: latest.season,
            currentEpisode: latest.episode,
          });
        }),
      );
    },
    [],
  );

  const saveShow = useCallback(
    (summary: TmdbTvSummary, status: TrackingStatus = 'PLAN_TO_WATCH') => {
      setShows((currentShows) => {
        if (currentShows.some((show) => show.id === String(summary.id))) {
          return currentShows;
        }
        return [...currentShows, trackedFromTmdb(summary, null, status)];
      });
      getTvShowDetails(String(summary.id)).then((details) => {
        if (!details) return;
        setShows((currentShows) =>
          currentShows.map((show) =>
            show.id === String(summary.id)
              ? deriveTracking({
                  ...show,
                  ...trackedFromTmdb(summary, details, show.status),
                  watchedEpisodeIds: show.watchedEpisodeIds,
                  watchedEpisodePositions: show.watchedEpisodePositions,
                  episodeRatings: show.episodeRatings,
                  episodeCardShowRatings: show.episodeCardShowRatings,
                  watchedEpisodesCount: show.watchedEpisodesCount,
                  currentSeason: show.currentSeason,
                  currentEpisode: show.currentEpisode,
                  lastWatchedAt: show.lastWatchedAt,
                })
              : show,
          ),
        );
      });
    },
    [],
  );

  const setEpisodeRating = useCallback(
    (
      showId: string,
      episodeId: string,
      rating: number,
      identity?: { ratingKey: string; userId: string },
    ) => {
      const normalizedRating = Math.max(0, Math.min(10, Math.round(rating)));
      setShows((currentShows) =>
        currentShows.map((show) =>
          show.id === showId
            ? {
                ...show,
                episodeRatings: {
                  ...(show.episodeRatings ?? {}),
                  [episodeId]: normalizedRating,
                },
                episodeCardShowRatings: identity
                  ? {
                      ...(show.episodeCardShowRatings ?? {}),
                      [identity.ratingKey]: {
                        ...(show.episodeCardShowRatings?.[identity.ratingKey] ?? {}),
                        [identity.userId]: normalizedRating,
                      },
                    }
                  : show.episodeCardShowRatings,
              }
            : show,
        ),
      );
    },
    [],
  );

  const setSeasonEpisodeProgress = useCallback(
    (
      showId: string,
      season: number,
      pivotEpisode: number,
      watched: boolean,
      episodes: { episode: number; fallbackId: string; id: string }[],
    ) => {
      setShows((currentShows) =>
        currentShows.map((show) => {
          if (show.id !== showId) return show;

          const affected = episodes.filter((item) =>
            watched ? item.episode <= pivotEpisode : item.episode >= pivotEpisode,
          );
          const affectedIds = new Set(
            affected.flatMap((item) => [item.id, item.fallbackId]),
          );
          const nextIds = new Set(
            show.watchedEpisodeIds.filter((episodeId) => !affectedIds.has(episodeId)),
          );
          const nextPositions = { ...show.watchedEpisodePositions };

          affected.forEach((item) => {
            delete nextPositions[item.id];
            delete nextPositions[item.fallbackId];
            if (watched) {
              nextIds.add(item.id);
              nextPositions[item.id] = { episode: item.episode, season };
            }
          });

          const watchedInSeason = episodes.filter(
            (item) => nextIds.has(item.id) || nextIds.has(item.fallbackId),
          );
          const latestWatchedEpisode = watchedInSeason.reduce(
            (latest, item) => Math.max(latest, item.episode),
            0,
          );
          const hasNextEpisode =
            latestWatchedEpisode > 0 &&
            episodes.some((item) => item.episode === latestWatchedEpisode + 1);

          return deriveTracking({
            ...show,
            currentEpisode:
              latestWatchedEpisode > 0
                ? latestWatchedEpisode + (hasNextEpisode ? 1 : 0)
                : 0,
            currentSeason: latestWatchedEpisode > 0 ? season : show.currentSeason,
            lastWatchedAt: watched ? new Date().toISOString() : show.lastWatchedAt,
            watchedEpisodeIds: Array.from(nextIds),
            watchedEpisodePositions: nextPositions,
          });
        }),
      );
    },
    [],
  );

  const value = useMemo<TrackingContextValue>(
    () => ({
      shows,
      isHydrated,
      getShow: (showId) => shows.find((show) => show.id === showId),
      markEpisodeWatched,
      markEpisodeUnwatched,
      toggleEpisode,
      saveShow,
      setEpisodeRating,
      setSeasonEpisodeProgress,
    }),
    [
      isHydrated,
      markEpisodeUnwatched,
      markEpisodeWatched,
      shows,
      toggleEpisode,
      saveShow,
      setEpisodeRating,
      setSeasonEpisodeProgress,
    ],
  );

  return (
    <TrackingContext.Provider value={value}>
      {children}
    </TrackingContext.Provider>
  );
}

export function useTracking() {
  const context = useContext(TrackingContext);
  if (!context) {
    throw new Error('useTracking must be used inside TrackingProvider');
  }
  return context;
}
