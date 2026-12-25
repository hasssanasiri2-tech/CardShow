export type TrackingStatus = 'PLAN_TO_WATCH' | 'WATCHING' | 'COMPLETED';

export type EpisodePosition = {
  season: number;
  episode: number;
};

export type TrackedShow = {
  id: string;
  title: string;
  posterPath: string;
  backdropPath?: string | null;
  overview?: string;
  voteAverage?: number;
  genres?: string[];
  firstAirDate?: string;
  numberOfSeasons?: number;
  status: TrackingStatus;
  currentSeason: number;
  currentEpisode: number;
  watchedEpisodeIds: string[];
  watchedEpisodePositions: Record<string, EpisodePosition>;
  episodeRatings?: Record<string, number>;
  episodeCardShowRatings?: Record<string, Record<string, number>>;
  watchedEpisodesCount: number;
  totalEpisodesCount: number;
  progress: number;
  lastWatchedAt: string | null;
};
