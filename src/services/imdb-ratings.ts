export type ImdbRatingResult = {
  rating: number;
  votes: number;
};

type ImdbRatingProvider = {
  getRating: (imdbId: string) => Promise<ImdbRatingResult | null>;
};

const datasetProvider: ImdbRatingProvider = {
  async getRating(imdbId) {
    if (!process.env.EXPO_PUBLIC_IMDB_BASE_URL) return null;
    if (!/^tt\d+$/.test(imdbId)) {
      console.warn('IMDb dataset error:', 'Invalid IMDb ID');
      return null;
    }

    try {
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_IMDB_BASE_URL}/api/imdb-rating/${encodeURIComponent(imdbId)}`,
        { cache: 'no-store' },
      );
      const payload = (await response.json()) as {
        imdb_id: string;
        rating: number | null;
        votes: number | null;
      };

      if (!response.ok) {
        console.warn('IMDb dataset error:', response.status);
        return null;
      }

      if (payload.imdb_id !== imdbId) {
        console.warn('IMDb dataset error:', 'IMDb ID mismatch');
        return null;
      }

      console.info('Dataset rating:', payload.rating ?? 'unavailable');
      console.info('Dataset votes:', payload.votes ?? 'unavailable');

      if (payload.rating === null || payload.votes === null) {
        return null;
      }

      return {
        rating: payload.rating,
        votes: payload.votes,
      };
    } catch (error) {
      console.warn('IMDb dataset fetch error:', error);
      return null;
    }
  },
};

export function getImdbRating(imdbId: string | null | undefined) {
  return imdbId ? datasetProvider.getRating(imdbId) : Promise.resolve(null);
}
