import { PropsWithChildren, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  BackHandler,
  FlatList,
  GestureResponderEvent,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { theme } from '@/constants/theme';
import { getImdbRating } from '@/services/imdb-ratings';
import {
  getTvSeason,
  getTvEpisodeCredits,
  getTvShowCredits,
  getTvShowDetails,
  getTvShowExternalIds,
  getTvShowImages,
  getTvShowVideos,
  getPersonExternalIds,
  selectOfficialTrailer,
  selectTvLogo,
  TmdbCastMember,
  TmdbCrewMember,
  TmdbEpisode,
  TmdbShowDetails,
  TmdbVideo,
  tmdbImage,
} from '@/services/tmdb';
import { useTracking } from '@/store/tracking-store';

type FocusTab = 'Overview' | 'Episodes' | 'Cast';
type EpisodeOverlay = {
  episode: TmdbEpisode;
  episodeId: string;
};
type CommunityTab = 'reviews' | 'moments';
type CommunityComposer = CommunityTab | null;
type EpisodeReview = { rating: number; spoiler: boolean; text: string };
type EpisodeMoment = { caption: string; spoiler: boolean };
type EpisodeWatchingFriend = {
  avatarUrl: string;
  id: string;
};
type EpisodeWatchingFriends = Record<string, EpisodeWatchingFriend[]>;
type CardShowRatingBucket = {
  count: number;
  percentage: number;
  score: 1 | 2 | 3 | 4 | 5;
};
type CardShowEpisodeRatingSummary = {
  average: number | null;
  buckets: CardShowRatingBucket[];
  total: number;
};
type ProductionCompany = TmdbShowDetails['production_companies'][number];

const TABS: FocusTab[] = ['Overview', 'Episodes', 'Cast'];
const CURRENT_LOCAL_USER_ID = 'local-profile';
const EPISODE_FOCUS_ITEM_HEIGHT = 58;
const EPISODE_FOCUS_VIEWPORT_HEIGHT = EPISODE_FOCUS_ITEM_HEIGHT * 5;
const CIRCLE_LAYOUT: ViewStyle[] = [
  { height: 320, left: -130, top: -85, width: 320 },
  { height: 390, right: -175, top: 90, width: 390 },
  { bottom: 25, height: 220, left: -80, width: 220 },
  { bottom: -125, height: 300, right: -105, width: 300 },
];

function formatCompactVotes(votes: number) {
  if (votes >= 1_000_000) return `${Math.floor(votes / 100_000) / 10}M`;
  if (votes >= 100_000) return `${Math.floor(votes / 1_000)}K`;
  if (votes >= 1_000) return `${Math.floor(votes / 100) / 10}K`;
  return String(votes);
}

function formatAirDate(airDate: string | null) {
  if (!airDate) return 'Air date unavailable';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${airDate}T00:00:00Z`));
}

const EMPTY_CARDSHOW_RATING: CardShowEpisodeRatingSummary = {
  average: null,
  buckets: ([1, 2, 3, 4, 5] as const).map((score) => ({
    count: 0,
    percentage: 0,
    score,
  })),
  total: 0,
};

function summarizeEpisodeRatings(
  ratings: Record<string, number> | undefined,
): CardShowEpisodeRatingSummary {
  const values = Object.values(ratings ?? {})
    .filter((rating) => Number.isFinite(rating) && rating > 0)
    .map((rating) => rating / 2);
  const total = values.length;
  if (!total) return EMPTY_CARDSHOW_RATING;

  return {
    average: values.reduce((sum, rating) => sum + rating, 0) / total,
    buckets: ([1, 2, 3, 4, 5] as const).map((score) => {
      const count = values.filter((rating) => rating === score).length;
      return {
        count,
        percentage: count / total,
        score,
      };
    }),
    total,
  };
}

function CardShowScorePoints({
  onChange,
  rating,
  summary,
}: {
  onChange: (rating: number) => void;
  rating: number;
  summary: CardShowEpisodeRatingSummary;
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [focusedScore, setFocusedScore] = useState<number | null>(null);
  const reveal = useSharedValue(0);
  const markerPosition = useSharedValue(
    rating > 0 ? Math.max(0, Math.min(1, (rating / 2 - 1) / 4)) : 0,
  );

  useEffect(() => {
    reveal.value = withTiming(1, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });
  }, [reveal]);

  useEffect(() => {
    markerPosition.value = withTiming(
      rating > 0 ? Math.max(0, Math.min(1, (rating / 2 - 1) / 4)) : 0,
      {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      },
    );
  }, [markerPosition, rating]);

  const revealStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [
      {
        scaleX: interpolate(
          reveal.value,
          [0, 1],
          [0.86, 1],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));
  const markerStyle = useAnimatedStyle(() => ({
    left: `${interpolate(
      markerPosition.value,
      [0, 1],
      [0, 100],
      Extrapolation.CLAMP,
    )}%`,
  }));
  const activeLineStyle = useAnimatedStyle(() => ({
    width: `${interpolate(
      markerPosition.value,
      [0, 1],
      [0, 100],
      Extrapolation.CLAMP,
    )}%`,
  }));

  const updateFromGesture = (event: GestureResponderEvent) => {
    if (!trackWidth) return;
    const fraction = Math.max(0, Math.min(1, event.nativeEvent.locationX / trackWidth));
    const snappedScore = Math.round((1 + fraction * 4) * 2) / 2;
    onChange(snappedScore * 2);
  };

  return (
    <View style={styles.cardShowScoreSection}>
      <Text style={styles.orbitSectionLabel}>CARDSHOW SCORE</Text>
      <Text style={styles.cardShowAverage}>
        {summary.average === null ? '—' : summary.average.toFixed(1)}
      </Text>
      <Text style={styles.cardShowRatingCount}>
        {summary.total > 0
          ? `${formatCompactVotes(summary.total)} ${summary.total === 1 ? 'rating' : 'ratings'}`
          : 'No ratings yet'}
      </Text>
      <Animated.View
        accessibilityLabel="Rate this episode"
        accessibilityRole="adjustable"
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => {
          event.stopPropagation();
          updateFromGesture(event);
        }}
        onResponderMove={(event) => {
          event.stopPropagation();
          updateFromGesture(event);
        }}
        onResponderTerminationRequest={() => false}
        onStartShouldSetResponder={() => true}
        style={[styles.ratingTrack, revealStyle]}>
        <View pointerEvents="none" style={styles.ratingBaseLine} />
        {rating > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.ratingActiveLine, activeLineStyle]}
          />
        ) : null}
        {([1, 2, 3, 4, 5] as const).map((score, index) => {
          const bucket = summary.buckets.find((item) => item.score === score);
          const active = rating > 0 && score <= Math.floor(rating / 2);
          return (
            <Pressable
              key={score}
              onHoverIn={() => setFocusedScore(score)}
              onHoverOut={() => setFocusedScore(null)}
              onPress={(event) => {
                event.stopPropagation();
                setFocusedScore((current) => (current === score ? null : score));
              }}
              style={[
                styles.ratingLabelHit,
                { left: `${(index / 4) * 100}%` },
              ]}>
              <Text
                style={[
                  styles.ratingTrackLabel,
                  active && styles.ratingTrackLabelActive,
                ]}>
                {score}
              </Text>
              {focusedScore === score ? (
                <View style={styles.ratingDistributionTooltip}>
                  <Text style={styles.ratingTooltipScore}>{score}</Text>
                  <Text style={styles.ratingTooltipText}>
                    {(bucket?.count ?? 0).toLocaleString()} ratings
                  </Text>
                  <Text style={styles.ratingTooltipText}>
                    {Math.round((bucket?.percentage ?? 0) * 100)}%
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
        {rating > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.ratingDiamond, markerStyle]}
          />
        ) : null}
      </Animated.View>
    </View>
  );
}

function WatchedByFriends({ friends }: { friends: EpisodeWatchingFriend[] }) {
  const visibleFriends = friends.slice(0, 4);
  const remainingCount = Math.max(0, friends.length - visibleFriends.length);

  return (
    <View pointerEvents="none" style={styles.watchedByFriends}>
      <Text style={styles.watchedByFriendsLabel}>WATCHED BY FRIENDS</Text>
      {visibleFriends.length ? (
        <View style={styles.friendAvatarRow}>
          {visibleFriends.map((friend, index) => (
            <Image
              key={friend.id}
              source={{ uri: friend.avatarUrl }}
              style={[
                styles.friendAvatar,
                index > 0 && styles.friendAvatarOverlap,
              ]}
            />
          ))}
          {remainingCount > 0 ? (
            <Text style={styles.remainingFriends}>+{remainingCount}</Text>
          ) : null}
        </View>
      ) : (
        <Text style={styles.noFriendsText}>No friends yet</Text>
      )}
    </View>
  );
}

function ProductionCompanyBadge({
  company,
}: {
  company: ProductionCompany;
}) {
  const logoUrl = tmdbImage(company.logo_path, 'w185');
  const [logoFailed, setLogoFailed] = useState(false);
  const meaningfulWords = company.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .filter(
      (word) =>
        !['studio', 'studios', 'production', 'productions', 'entertainment'].includes(
          word.toLowerCase(),
        ),
    );
  const primaryWord = meaningfulWords[0] ?? company.name.trim().slice(0, 3);
  const initials =
    meaningfulWords.length > 1
      ? meaningfulWords.map((word) => word[0]).join('').slice(0, 3).toUpperCase()
      : primaryWord.length <= 7
        ? primaryWord
        : primaryWord.slice(0, 3).toUpperCase() || 'TV';

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  return (
    <View
      accessibilityLabel={company.name}
      style={styles.productionCompanyLogoContainer}>
      {logoUrl && !logoFailed ? (
        <Image
          onError={() => {
            console.info('Final rendered type:', 'fallback text');
            setLogoFailed(true);
          }}
          onLoad={() => console.info('Final rendered type:', 'logo')}
          resizeMode="contain"
          source={{ uri: logoUrl }}
          style={styles.productionCompanyLogo}
        />
      ) : (
        <Text
          adjustsFontSizeToFit
          minimumFontScale={0.65}
          numberOfLines={1}
          style={styles.productionCompanyInitials}>
          {initials}
        </Text>
      )}
    </View>
  );
}

function EpisodeFocusItem({
  children,
  index,
  scrollY,
}: PropsWithChildren<{
  index: number;
  scrollY: SharedValue<number>;
}>) {
  const animatedStyle = useAnimatedStyle(() => {
    const position =
      (index * EPISODE_FOCUS_ITEM_HEIGHT - scrollY.value) /
      EPISODE_FOCUS_ITEM_HEIGHT;
    const distance = Math.abs(position);
    return {
      opacity: interpolate(
        distance,
        [0, 1, 2, 3],
        [1, 0.7, 0.4, 0.08],
        Extrapolation.CLAMP,
      ),
      transform: [
        {
          scale: interpolate(
            distance,
            [0, 1, 2, 3],
            [1, 0.92, 0.82, 0.72],
            Extrapolation.CLAMP,
          ),
        },
        {
          translateX: interpolate(
            distance,
            [0, 1, 2, 3],
            [0, 10, 20, 28],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.episodeFocusItem,
        { height: EPISODE_FOCUS_ITEM_HEIGHT },
        animatedStyle,
      ]}>
      {children}
    </Animated.View>
  );
}

function CinematicLighting() {
  return (
    <Svg
      height="100%"
      pointerEvents="none"
      preserveAspectRatio="none"
      style={StyleSheet.absoluteFill}
      width="100%">
      <Defs>
        <LinearGradient id="leftFade" x1="0" x2="1" y1="0" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity="0.9" />
          <Stop offset="0.2" stopColor="#000" stopOpacity="0.78" />
          <Stop offset="0.38" stopColor="#000" stopOpacity="0.52" />
          <Stop offset="0.55" stopColor="#000" stopOpacity="0.2" />
          <Stop offset="0.7" stopColor="#000" stopOpacity="0.05" />
          <Stop offset="1" stopColor="#000" stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id="bottomFade" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <Stop offset="0.75" stopColor="#000" stopOpacity="0.15" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.58" />
        </LinearGradient>
        <LinearGradient id="topFade" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <Stop offset="0.2" stopColor="#000" stopOpacity="0" />
        </LinearGradient>
        <RadialGradient id="edgeVignette" cx="50%" cy="48%" r="70%">
          <Stop offset="0.58" stopColor="#000" stopOpacity="0" />
          <Stop offset="0.82" stopColor="#000" stopOpacity="0.05" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </RadialGradient>
      </Defs>
      <Rect fill="url(#leftFade)" height="100%" width="100%" x="0" y="0" />
      <Rect fill="url(#bottomFade)" height="100%" width="100%" x="0" y="0" />
      <Rect fill="url(#topFade)" height="100%" width="100%" x="0" y="0" />
      <Rect fill="url(#edgeVignette)" height="100%" width="100%" x="0" y="0" />
    </Svg>
  );
}

export default function ShowFocusScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { height, width } = useWindowDimensions();
  const {
    getShow,
    setEpisodeRating,
    setSeasonEpisodeProgress,
    shows,
  } = useTracking();
  const show = getShow(id);
  const [activeTab, setActiveTab] = useState<FocusTab>('Overview');
  const [details, setDetails] = useState<TmdbShowDetails | null>(null);
  const [cast, setCast] = useState<TmdbCastMember[]>([]);
  const [crew, setCrew] = useState<TmdbCrewMember[]>([]);
  const [trailer, setTrailer] = useState<TmdbVideo | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [imdbRating, setImdbRating] = useState<number | null>(null);
  const [imdbVotes, setImdbVotes] = useState<number | null>(null);
  const [imdbRatingStatus, setImdbRatingStatus] = useState<
    'loading' | 'available' | 'unavailable'
  >('loading');
  const [personImdbIds, setPersonImdbIds] = useState<Record<number, string>>({});
  const [episodes, setEpisodes] = useState<TmdbEpisode[]>([]);
  const [expandedEpisodeId, setExpandedEpisodeId] = useState<string | null>(null);
  const [episodeOverlay, setEpisodeOverlay] = useState<EpisodeOverlay | null>(null);
  const [communityTab, setCommunityTab] = useState<CommunityTab>('reviews');
  const [communityComposer, setCommunityComposer] = useState<CommunityComposer>(null);
  const [reviewDraft, setReviewDraft] = useState('');
  const [momentCaption, setMomentCaption] = useState('');
  const [spoilerDraft, setSpoilerDraft] = useState(false);
  const [reviewsByEpisode, setReviewsByEpisode] = useState<Record<string, EpisodeReview[]>>({});
  const [momentsByEpisode, setMomentsByEpisode] = useState<Record<string, EpisodeMoment[]>>({});
  const [episodeWatchingFriends] = useState<EpisodeWatchingFriends>({});
  const [season, setSeason] = useState(Math.max(1, show?.currentSeason ?? 1));
  const episodeListRef = useRef<FlatList<TmdbEpisode>>(null);
  const episodeScrollY = useSharedValue(0);
  const transition = useSharedValue(0);
  const compact = width < 700;
  const panelWidth = Math.min(width * 0.92, 1180, (height - 24) * 1.58);
  const panelHeight = panelWidth / 1.58;

  const watchingShows = useMemo(
    () => shows.filter((item) => item.status === 'WATCHING').slice(0, 4),
    [shows],
  );
  const episodeScrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      episodeScrollY.value = event.contentOffset.y;
    },
  });

  useEffect(() => {
    transition.value = withTiming(1, {
      duration: 400,
      easing: Easing.out(Easing.cubic),
    });
  }, [transition]);

  useEffect(() => {
    let active = true;
    if (!id) return;
    Promise.all([
      getTvShowDetails(id),
      getTvShowCredits(id),
      getTvEpisodeCredits(id, show?.currentSeason ?? 0, show?.currentEpisode ?? 0),
    ]).then(
      ([showDetails, credits, episodeCredits]) => {
        if (!active) return;
        setDetails(showDetails);
        setCast(
          Array.from(
            new Map(
              [...(credits?.cast ?? []), ...(episodeCredits?.cast ?? [])].map((person) => [
                person.id,
                person,
              ]),
            ).values(),
          ),
        );
        setCrew(
          Array.from(
            new Map(
              [...(credits?.crew ?? []), ...(episodeCredits?.crew ?? [])].map((person) => [
                `${person.id}:${person.job}`,
                person,
              ]),
            ).values(),
          ),
        );
      },
    );
    return () => {
      active = false;
    };
  }, [id, show?.currentEpisode, show?.currentSeason]);

  useEffect(() => {
    let active = true;
    if (!id || !details) return;
    Promise.all([
      getTvShowImages(id, details.original_language),
      getTvShowVideos(id, details.original_language),
    ]).then(([images, videos]) => {
      if (!active) return;
      const logo = selectTvLogo(images?.logos ?? [], details.original_language);
      const nextLogoUrl = tmdbImage(logo?.file_path, 'w500');
      setLogoLoaded(false);
      setLogoFailed(false);
      setLogoUrl(nextLogoUrl);
      setTrailer(
        selectOfficialTrailer(videos?.results ?? [], details.original_language),
      );
    });
    return () => {
      active = false;
    };
  }, [details, id]);

  useEffect(() => {
    const companies = details?.production_companies ?? [];
    const selectedCompany = companies[0] ?? null;
    console.info('Production companies:', companies);
    console.info('Selected company:', selectedCompany);
    console.info('Company name:', selectedCompany?.name ?? 'unavailable');
    console.info('logo_path:', selectedCompany?.logo_path ?? null);
    if (!selectedCompany?.logo_path) {
      console.info('Final rendered type:', 'fallback text');
    }
  }, [details]);

  useEffect(() => {
    let active = true;
    setImdbRating(null);
    setImdbVotes(null);
    setImdbRatingStatus('loading');

    if (!id) {
      setImdbRatingStatus('unavailable');
      return () => {
        active = false;
      };
    }

    console.info('TMDB ID:', id);

    getTvShowExternalIds(id)
      .then(async (externalIds) => {
        if (!active) return;
        const imdbId = externalIds?.imdb_id;
        console.info('TMDB external_ids response:', externalIds);
        console.info('IMDb ID:', imdbId ?? 'unavailable');
        if (!imdbId) {
          console.warn('IMDb dataset error:', 'IMDb ID unavailable');
          setImdbRatingStatus('unavailable');
          return;
        }

        const rating = await getImdbRating(imdbId);
        if (!active) return;
        console.info('IMDb rating result:', rating?.rating ?? 'unavailable');
        setImdbRating(rating?.rating ?? null);
        setImdbVotes(rating?.votes ?? null);
        setImdbRatingStatus(rating ? 'available' : 'unavailable');
      })
      .catch((error) => {
        console.warn('IMDb dataset integration error:', error);
        if (active) {
          setImdbRating(null);
          setImdbVotes(null);
          setImdbRatingStatus('unavailable');
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  const creditedPeople = useMemo(() => {
    const importantJobs = new Set([
      'Director',
      'Writer',
      'Screenplay',
      'Executive Producer',
      'Producer',
      'Creator',
      'Director of Photography',
      'Editor',
      'Original Music Composer',
      'Showrunner',
    ]);
    const creators: TmdbCrewMember[] = (details?.created_by ?? []).map((person) => ({
      ...person,
      department: 'Writing',
      job: 'Creator',
    }));
    const importantCrew = crew.filter((person) => importantJobs.has(person.job));
    const all = [...cast, ...creators, ...importantCrew];
    return Array.from(new Map(all.map((person) => [person.id, person])).values());
  }, [cast, crew, details]);

  useEffect(() => {
    let active = true;
    Promise.all(
      creditedPeople.map(async (person) => ({
        id: person.id,
        externalIds: await getPersonExternalIds(person.id),
      })),
    ).then((results) => {
      if (!active) return;
      setPersonImdbIds(
        Object.fromEntries(
          results
            .filter((result) => result.externalIds?.imdb_id)
            .map((result) => [result.id, result.externalIds!.imdb_id!]),
        ),
      );
    });
    return () => {
      active = false;
    };
  }, [creditedPeople]);

  useEffect(() => {
    let active = true;
    if (!id) return;
    setExpandedEpisodeId(null);
    setEpisodes([]);
    getTvSeason(id, season).then((result) => {
      if (!active) return;
      const nextEpisodes = result?.episodes ?? [];
      setEpisodes(nextEpisodes);
      if (nextEpisodes.length) {
        const targetEpisode = Math.max(1, show?.currentEpisode || 1);
        const targetIndex = Math.max(
          0,
          nextEpisodes.findIndex((episode) => episode.episode_number === targetEpisode),
        );
        const focusedEpisode = nextEpisodes[targetIndex] ?? nextEpisodes[0];
        setExpandedEpisodeId(
          focusedEpisode.id
            ? String(focusedEpisode.id)
            : `${id}:S${focusedEpisode.season_number}E${focusedEpisode.episode_number}`,
        );
        requestAnimationFrame(() => {
          episodeListRef.current?.scrollToIndex({
            animated: false,
            index: targetIndex,
          });
        });
      }
    });
    return () => {
      active = false;
    };
  }, [id, season, show?.currentEpisode]);

  useEffect(() => {
    if (activeTab !== 'Episodes') {
      setExpandedEpisodeId(null);
    }
  }, [activeTab]);

  const returnToShow = useCallback(() => {
    router.dismissTo('/watchlist');
  }, [router]);

  function close() {
    transition.value = withTiming(
      0,
      { duration: 280, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(returnToShow)();
      },
    );
  }

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  });

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(transition.value, [0, 1], [0, 1], Extrapolation.CLAMP),
  }));
  const panelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(transition.value, [0, 0.3, 1], [0, 0.4, 1], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(transition.value, [0, 1], [0.92, 1], Extrapolation.CLAMP) },
      { translateY: interpolate(transition.value, [0, 1], [22, 0], Extrapolation.CLAMP) },
    ],
  }));

  if (!show) {
    return (
      <View style={styles.missing}>
        <Text style={styles.missingText}>Show unavailable</Text>
        <Pressable onPress={returnToShow}>
          <Text style={styles.missingAction}>Return to Watch List</Text>
        </Pressable>
      </View>
    );
  }

  const backdrop = tmdbImage(details?.backdrop_path, 'original') ?? show.posterPath;
  const seasonNumbers =
    details?.seasons
      .filter((item) => item.season_number > 0)
      .map((item) => item.season_number) ?? [];
  const primaryProductionCompany = details?.production_companies?.[0] ?? null;
  const focusedEpisode =
    episodes.find((episode) => {
      const episodeId = episode.id
        ? String(episode.id)
        : `${show.id}:S${episode.season_number}E${episode.episode_number}`;
      return episodeId === expandedEpisodeId;
    }) ?? episodes[0] ?? null;
  const focusedFallbackId = focusedEpisode
    ? `${id}:S${focusedEpisode.season_number}E${focusedEpisode.episode_number}`
    : null;
  const focusedEpisodeId = focusedEpisode
    ? focusedEpisode.id
      ? String(focusedEpisode.id)
      : focusedFallbackId!
    : null;
  const focusedUserRating = focusedEpisodeId
    ? show.episodeRatings?.[focusedEpisodeId] ??
      (focusedFallbackId ? show.episodeRatings?.[focusedFallbackId] : undefined) ??
      0
    : 0;
  const focusedRatingDataset = focusedFallbackId
    ? show.episodeCardShowRatings?.[focusedFallbackId]
    : undefined;
  const focusedCardShowRating = summarizeEpisodeRatings(focusedRatingDataset);
  const overlayFallbackId = episodeOverlay
    ? `${show.id}:S${episodeOverlay.episode.season_number}E${episodeOverlay.episode.episode_number}`
    : null;
  const overlayUserRating = episodeOverlay
    ? show.episodeRatings?.[episodeOverlay.episodeId] ??
      (overlayFallbackId ? show.episodeRatings?.[overlayFallbackId] : undefined) ??
      0
    : 0;

  return (
    <Animated.View style={[styles.scrim, scrimStyle]}>
      <View style={styles.blackBase} />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.decorativeLayer}>
        {CIRCLE_LAYOUT.map((circle, index) => {
          const source = watchingShows[index % Math.max(1, watchingShows.length)]?.posterPath;
          if (!source) return null;
          return (
            <View
              accessible={false}
              key={`${source}-${index}`}
              pointerEvents="none"
              style={[styles.atmosphereCircle, circle]}>
              <Image accessible={false} blurRadius={40} source={{ uri: source }} style={styles.circleImage} />
              <View style={styles.circleShade} />
            </View>
          );
        })}
      </View>

      <SafeAreaView pointerEvents="box-none" style={styles.foregroundLayer}>
        <Animated.View
          style={[
            styles.panelShell,
            { height: panelHeight, width: panelWidth },
            panelStyle,
          ]}>
          <View pointerEvents="none" style={styles.purpleAmbient} />
          <View style={styles.panel}>
            <Image source={{ uri: backdrop }} style={styles.panelBackdrop} />
            <CinematicLighting />

            <Pressable
              accessibilityLabel="Close show focus"
              onPress={close}
              style={[styles.close, compact && styles.closeCompact]}>
              <Text style={styles.closeText}>×</Text>
            </Pressable>

            <ScrollView
              contentContainerStyle={[
                styles.panelContent,
                compact && styles.panelContentCompact,
              ]}
              showsVerticalScrollIndicator={false}>
            <View style={styles.tabs}>
              {TABS.map((tab) => (
                <Pressable key={tab} onPress={() => setActiveTab(tab)} style={styles.tab}>
                  <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                    {tab}
                  </Text>
                  {activeTab === tab && <View style={styles.activeUnderline} />}
                </Pressable>
              ))}
            </View>

            {logoUrl && !logoFailed ? (
              <View style={[styles.logoFrame, compact && styles.logoFrameCompact]}>
                <View pointerEvents="none" style={styles.logoVisibilityGlow} />
                <Image
                  accessibilityLabel={`${details?.name ?? show.title} logo`}
                  onError={() => {
                    setLogoLoaded(false);
                    setLogoFailed(true);
                  }}
                  onLoad={() => setLogoLoaded(true)}
                  resizeMode="contain"
                  source={{ uri: logoUrl }}
                  style={styles.showLogo}
                />
                {!logoLoaded && (
                  <Text
                    numberOfLines={2}
                    style={[styles.logoFallbackTitle, compact && styles.logoFallbackTitleCompact]}>
                    {details?.name ?? show.title}
                  </Text>
                )}
              </View>
            ) : (
              <Text
                numberOfLines={2}
                style={[styles.title, compact && styles.titleCompact]}>
                {details?.name ?? show.title}
              </Text>
            )}

            <View style={styles.metadataRow}>
              {!!details?.genres.length && (
                <Text numberOfLines={1} style={styles.genres}>
                  {details.genres.slice(0, 4).map((genre) => genre.name).join(' / ')}
                </Text>
              )}
              {activeTab === 'Overview' && (
                <Text style={styles.imdbRating}>
                  {imdbRatingStatus === 'loading'
                    ? 'IMDb loading...'
                    : imdbRatingStatus === 'available' &&
                        imdbRating !== null &&
                        imdbVotes !== null
                      ? `★ ${imdbRating.toFixed(1)} • IMDb · ${formatCompactVotes(imdbVotes)} ratings`
                      : 'IMDb unavailable'}
                </Text>
              )}
            </View>

            {activeTab === 'Overview' && (
              <View style={styles.contentSection}>
                <Text
                  numberOfLines={compact ? 3 : 5}
                  style={[styles.overview, compact && styles.overviewCompact]}>
                  {details?.overview ||
                    'TMDB metadata will appear here when a valid TMDB show ID and API key are available.'}
                </Text>
                <View style={styles.position}>
                  <Text style={styles.positionLabel}>CONTINUE WATCHING</Text>
                  <Text style={[styles.positionValue, compact && styles.positionValueCompact]}>
                    Season {Math.max(1, show.currentSeason)} · Episode {Math.max(1, show.currentEpisode)}
                  </Text>
                  <Text style={styles.positionProgress}>
                    {show.watchedEpisodesCount} {show.watchedEpisodesCount === 1 ? 'episode' : 'episodes'} watched · {Math.round(show.progress * 100)}%
                  </Text>
                </View>
                {trailer && (
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${trailer.key}`)}
                    style={styles.trailerButton}>
                    <Text style={styles.trailerButtonText}>▶  OFFICIAL TRAILER</Text>
                  </Pressable>
                )}
              </View>
            )}

            {activeTab === 'Episodes' && (
              <View style={[styles.contentSection, styles.tabContentSection]}>
                <ScrollView
                  contentContainerStyle={styles.seasonListContent}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.seasonList}>
                  {seasonNumbers.map((number) => (
                    <Pressable
                      key={number}
                      onPress={() => {
                        setExpandedEpisodeId(null);
                        setSeason(number);
                      }}
                      style={[styles.seasonButton, season === number && styles.activeSeasonButton]}>
                      <Text style={[styles.seasonText, season === number && styles.activeSeasonText]}>
                        S{number}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
                {episodes.length ? (
                  <>
                    <Animated.FlatList
                      ref={episodeListRef}
                      contentContainerStyle={{
                        paddingVertical:
                          (EPISODE_FOCUS_VIEWPORT_HEIGHT - EPISODE_FOCUS_ITEM_HEIGHT) / 2,
                      }}
                      data={episodes}
                      decelerationRate="fast"
                      disableIntervalMomentum
                      getItemLayout={(_, index) => ({
                        index,
                        length: EPISODE_FOCUS_ITEM_HEIGHT,
                        offset: EPISODE_FOCUS_ITEM_HEIGHT * index,
                      })}
                      initialNumToRender={7}
                      keyExtractor={(episode) =>
                        episode.id
                          ? String(episode.id)
                          : `${show.id}:S${episode.season_number}E${episode.episode_number}`
                      }
                      maxToRenderPerBatch={7}
                      nestedScrollEnabled
                      onMomentumScrollEnd={(event) => {
                        const index = Math.max(
                          0,
                          Math.min(
                            episodes.length - 1,
                            Math.round(
                              event.nativeEvent.contentOffset.y /
                                EPISODE_FOCUS_ITEM_HEIGHT,
                            ),
                          ),
                        );
                        const episode = episodes[index];
                        setExpandedEpisodeId(
                          episode.id
                            ? String(episode.id)
                            : `${show.id}:S${episode.season_number}E${episode.episode_number}`,
                        );
                      }}
                      onScroll={episodeScrollHandler}
                      removeClippedSubviews
                      renderItem={({ item: episode, index }) => {
                        const fallbackId = `${show.id}:S${episode.season_number}E${episode.episode_number}`;
                        const episodeId = episode.id ? String(episode.id) : fallbackId;
                        const watched =
                          show.watchedEpisodeIds.includes(episodeId) ||
                          show.watchedEpisodeIds.includes(fallbackId);
                        const active = episodeId === focusedEpisodeId;
                        const runtime = episode.runtime
                          ? `${episode.runtime} min`
                          : 'Runtime unavailable';
                        return (
                          <EpisodeFocusItem index={index} scrollY={episodeScrollY}>
                            <View style={[styles.episodeRow, active && styles.episodeRowFocused]}>
                              <Pressable
                                accessibilityLabel={`Mark episode ${episode.episode_number} ${watched ? 'unwatched' : 'watched'}`}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: watched }}
                                onPress={() =>
                                  setSeasonEpisodeProgress(
                                    show.id,
                                    episode.season_number,
                                    episode.episode_number,
                                    !watched,
                                    episodes.map((seasonEpisode) => ({
                                      episode: seasonEpisode.episode_number,
                                      fallbackId: `${show.id}:S${seasonEpisode.season_number}E${seasonEpisode.episode_number}`,
                                      id: seasonEpisode.id
                                        ? String(seasonEpisode.id)
                                        : `${show.id}:S${seasonEpisode.season_number}E${seasonEpisode.episode_number}`,
                                    })),
                                  )
                                }
                                style={styles.episodeWatchedControl}>
                                <Text
                                  style={[
                                    styles.episodeWatchedCircle,
                                    watched && styles.episodeWatchedCircleActive,
                                  ]}>
                                  {watched ? '●' : '○'}
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => {
                                  setExpandedEpisodeId(episodeId);
                                  episodeListRef.current?.scrollToIndex({
                                    animated: true,
                                    index,
                                  });
                                }}
                                style={styles.episodeRowMain}>
                                <View style={styles.episodeRowTitle}>
                                  <Text
                                    style={[
                                      styles.episodeNumber,
                                      active && styles.episodeNumberFocused,
                                    ]}>
                                    E{String(episode.episode_number).padStart(2, '0')}
                                  </Text>
                                  <Text numberOfLines={1} style={styles.episodeName}>
                                    {episode.name}
                                  </Text>
                                </View>
                                <Text numberOfLines={1} style={styles.episodeMetaText}>
                                  {runtime} · {formatAirDate(episode.air_date)}
                                </Text>
                              </Pressable>
                              {primaryProductionCompany ? (
                                <ProductionCompanyBadge company={primaryProductionCompany} />
                              ) : null}
                            </View>
                          </EpisodeFocusItem>
                        );
                      }}
                      scrollEventThrottle={16}
                      showsVerticalScrollIndicator={false}
                      snapToAlignment="start"
                      snapToInterval={EPISODE_FOCUS_ITEM_HEIGHT}
                      style={styles.episodeFocusList}
                      windowSize={7}
                    />

                    {focusedEpisode && focusedEpisodeId && focusedFallbackId ? (
                      <View style={styles.episodeExpandedCard}>
                        <View style={styles.episodeStillFrame}>
                          {focusedEpisode.still_path ? (
                            <Image
                              resizeMode="cover"
                              source={{ uri: tmdbImage(focusedEpisode.still_path, 'w780')! }}
                              style={styles.episodeStill}
                            />
                          ) : (
                            <View style={styles.episodeStillPlaceholder} />
                          )}
                          <Svg
                            height="100%"
                            pointerEvents="none"
                            preserveAspectRatio="none"
                            style={StyleSheet.absoluteFill}
                            width="100%">
                            <Defs>
                              <LinearGradient id="focusedEpisodeStillFade" x1="0" x2="0" y1="0" y2="1">
                                <Stop offset="0.38" stopColor="#000" stopOpacity="0" />
                                <Stop offset="0.72" stopColor="#000" stopOpacity="0.72" />
                                <Stop offset="1" stopColor="#000" stopOpacity="1" />
                              </LinearGradient>
                            </Defs>
                            <Rect
                              fill="url(#focusedEpisodeStillFade)"
                              height="100%"
                              width="100%"
                              x="0"
                              y="0"
                            />
                          </Svg>
                        </View>
                        <View style={styles.episodeExpandedInfo}>
                          <WatchedByFriends
                            friends={episodeWatchingFriends[focusedEpisodeId] ?? []}
                          />
                          <CardShowScorePoints
                            onChange={(nextRating) => {
                              const previousRating =
                                focusedRatingDataset?.[CURRENT_LOCAL_USER_ID];
                              const nextDataset = {
                                ...(focusedRatingDataset ?? {}),
                                [CURRENT_LOCAL_USER_ID]: nextRating,
                              };
                              const nextSummary = summarizeEpisodeRatings(nextDataset);
                              console.info('Episode rating key:', focusedFallbackId);
                              console.info('Current user ID:', CURRENT_LOCAL_USER_ID);
                              console.info(
                                'Previous user rating:',
                                previousRating ? previousRating / 2 : null,
                              );
                              console.info('New user rating:', nextRating / 2);
                              console.info('Calculated average:', nextSummary.average?.toFixed(1) ?? null);
                              console.info('Calculated rating count:', nextSummary.total);
                              setEpisodeRating(show.id, focusedEpisodeId, nextRating, {
                                ratingKey: focusedFallbackId,
                                userId: CURRENT_LOCAL_USER_ID,
                              });
                            }}
                            rating={focusedUserRating}
                            summary={focusedCardShowRating}
                          />
                          <View style={styles.reviewsEntry}>
                            <Text style={styles.reviewsEntryText}>REVIEWS</Text>
                            <Text style={styles.reviewsEntryChevron}>→</Text>
                          </View>
                        </View>
                      </View>
                    ) : null}
                  </>
                ) : episodes.length ? episodes.map((episode) => {
                  const fallbackId = `${show.id}:S${episode.season_number}E${episode.episode_number}`;
                  const episodeId = episode.id ? String(episode.id) : fallbackId;
                  const watched =
                    show.watchedEpisodeIds.includes(episodeId) ||
                    show.watchedEpisodeIds.includes(fallbackId);
                  const expanded = expandedEpisodeId === episodeId;
                  const userRating =
                    show.episodeRatings?.[episodeId] ??
                    show.episodeRatings?.[fallbackId] ??
                    0;
                  const episodeRatingKey = fallbackId;
                  const episodeRatingDataset =
                    show.episodeCardShowRatings?.[episodeRatingKey];
                  const cardShowRating = summarizeEpisodeRatings(episodeRatingDataset);
                  const runtime = episode.runtime
                    ? `${episode.runtime} min`
                    : 'Runtime unavailable';
                  return (
                    <View
                      key={`${episode.season_number}-${episode.episode_number}`}
                      style={styles.episodeItem}>
                      <View style={styles.episodeRow}>
                        <Pressable
                          accessibilityLabel={
                            watched
                              ? `Mark episode ${episode.episode_number} unwatched`
                              : `Mark episode ${episode.episode_number} watched`
                          }
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: watched }}
                          onPress={() =>
                            setSeasonEpisodeProgress(
                              show.id,
                              episode.season_number,
                              episode.episode_number,
                              !watched,
                              episodes.map((seasonEpisode) => ({
                                episode: seasonEpisode.episode_number,
                                fallbackId: `${show.id}:S${seasonEpisode.season_number}E${seasonEpisode.episode_number}`,
                                id: seasonEpisode.id
                                  ? String(seasonEpisode.id)
                                  : `${show.id}:S${seasonEpisode.season_number}E${seasonEpisode.episode_number}`,
                              })),
                            )
                          }
                          style={styles.episodeWatchedControl}>
                          <Text
                            style={[
                              styles.episodeWatchedCircle,
                              watched && styles.episodeWatchedCircleActive,
                            ]}>
                            {watched ? '●' : '○'}
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} episode ${episode.episode_number}`}
                          accessibilityRole="button"
                          onPress={() =>
                            setExpandedEpisodeId((current) =>
                              current === episodeId ? null : episodeId,
                            )
                          }
                          style={styles.episodeRowMain}>
                          <View style={styles.episodeRowTitle}>
                            <Text style={styles.episodeNumber}>
                              E{String(episode.episode_number).padStart(2, '0')}
                            </Text>
                            <Text numberOfLines={1} style={styles.episodeName}>
                              {episode.name}
                            </Text>
                          </View>
                          <View style={styles.episodeRowMeta}>
                            <Text numberOfLines={1} style={styles.episodeMetaText}>
                              {runtime} · {formatAirDate(episode.air_date)}
                            </Text>
                          </View>
                        </Pressable>
                        {primaryProductionCompany ? (
                          <ProductionCompanyBadge company={primaryProductionCompany} />
                        ) : null}
                      </View>

                      {expanded && (
                        <View style={styles.episodeExpandedCard}>
                          <View style={styles.episodeStillFrame}>
                            {episode.still_path ? (
                              <Image
                                resizeMode="cover"
                                source={{ uri: tmdbImage(episode.still_path, 'w780')! }}
                                style={styles.episodeStill}
                              />
                            ) : (
                              <View style={styles.episodeStillPlaceholder} />
                            )}
                            <Svg
                              height="100%"
                              pointerEvents="none"
                              preserveAspectRatio="none"
                              style={StyleSheet.absoluteFill}
                              width="100%">
                              <Defs>
                                <LinearGradient id="episodeStillFade" x1="0" x2="0" y1="0" y2="1">
                                  <Stop offset="0.38" stopColor="#000" stopOpacity="0" />
                                  <Stop offset="0.72" stopColor="#000" stopOpacity="0.72" />
                                  <Stop offset="1" stopColor="#000" stopOpacity="1" />
                                </LinearGradient>
                              </Defs>
                              <Rect
                                fill="url(#episodeStillFade)"
                                height="100%"
                                width="100%"
                                x="0"
                                y="0"
                              />
                            </Svg>
                          </View>

                          <View style={styles.episodeExpandedInfo}>
                            <WatchedByFriends
                              friends={episodeWatchingFriends[episodeId] ?? []}
                            />
                            <CardShowScorePoints
                              onChange={(nextRating) => {
                                const previousRating =
                                  episodeRatingDataset?.[CURRENT_LOCAL_USER_ID];
                                const nextDataset = {
                                  ...(episodeRatingDataset ?? {}),
                                  [CURRENT_LOCAL_USER_ID]: nextRating,
                                };
                                const nextSummary = summarizeEpisodeRatings(nextDataset);
                                console.info('Episode rating key:', episodeRatingKey);
                                console.info('Current user ID:', CURRENT_LOCAL_USER_ID);
                                console.info(
                                  'Previous user rating:',
                                  previousRating ? previousRating / 2 : null,
                                );
                                console.info('New user rating:', nextRating / 2);
                                console.info(
                                  'All episode ratings:',
                                  Object.fromEntries(
                                    Object.entries(nextDataset).map(([userId, value]) => [
                                      userId,
                                      value / 2,
                                    ]),
                                  ),
                                );
                                console.info(
                                  'Calculated average:',
                                  nextSummary.average?.toFixed(1) ?? null,
                                );
                                console.info('Calculated rating count:', nextSummary.total);
                                setEpisodeRating(show.id, episodeId, nextRating, {
                                  ratingKey: episodeRatingKey,
                                  userId: CURRENT_LOCAL_USER_ID,
                                });
                              }}
                              rating={userRating}
                              summary={cardShowRating}
                            />
                          <View style={styles.reviewsEntry}>
                            <Text style={styles.reviewsEntryText}>REVIEWS</Text>
                            <Text style={styles.reviewsEntryChevron}>→</Text>
                          </View>
                          </View>
                        </View>
                      )}
                    </View>
                  );
                }) : (
                  <Text style={styles.emptyText}>Episode metadata is unavailable for this season.</Text>
                )}
              </View>
            )}

            {activeTab === 'Cast' && (
              <View style={[styles.contentSection, styles.tabContentSection]}>
                {creditedPeople.length ? (
                  <FlatList
                    data={creditedPeople}
                    horizontal
                    keyExtractor={(person) => String(person.id)}
                    renderItem={({ item }) => {
                      const imdbId = personImdbIds[item.id];
                      const role = 'character' in item ? item.character : item.job;
                      return (
                      <Pressable
                        disabled={!imdbId}
                        onPress={() => Linking.openURL(`https://www.imdb.com/name/${imdbId}/`)}
                        style={styles.castCard}>
                        {item.profile_path ? (
                          <Image source={{ uri: tmdbImage(item.profile_path, 'w185')! }} style={styles.castImage} />
                        ) : <View style={styles.castImageFallback} />}
                        <Text numberOfLines={1} style={styles.castName}>{item.name}</Text>
                        <Text numberOfLines={1} style={styles.characterName}>{role}</Text>
                      </Pressable>
                    )}}
                    showsHorizontalScrollIndicator={false}
                  />
                ) : <Text style={styles.emptyText}>Cast and crew metadata is unavailable.</Text>}
              </View>
            )}
            </ScrollView>
          </View>
        </Animated.View>
      </SafeAreaView>

      <Modal
        animationType="fade"
        onRequestClose={() => setEpisodeOverlay(null)}
        transparent
        visible={episodeOverlay !== null}>
        <Pressable
          onPress={() => setEpisodeOverlay(null)}
          style={styles.episodeModalScrim}>
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={styles.episodeModalSheet}>
            <Text numberOfLines={1} style={styles.episodeModalTitle}>
              E{episodeOverlay?.episode.episode_number} · {episodeOverlay?.episode.name}
            </Text>

            <View style={styles.communityTabs}>
              {(['reviews', 'moments'] as CommunityTab[]).map((tab) => (
                <Pressable
                  key={tab}
                  onPress={() => {
                    setCommunityTab(tab);
                    setCommunityComposer(null);
                  }}
                  style={[
                    styles.communityTab,
                    communityTab === tab && styles.communityTabActive,
                  ]}>
                  <Text
                    style={[
                      styles.communityTabText,
                      communityTab === tab && styles.communityTabTextActive,
                    ]}>
                    {tab.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>

            {communityTab === 'reviews' && communityComposer !== 'reviews' && (
              <Pressable
                onPress={() => {
                  setReviewDraft('');
                  setSpoilerDraft(false);
                  setCommunityComposer('reviews');
                }}
                style={styles.communityCreate}>
                <Text style={styles.communityCreateText}>Write a Review</Text>
              </Pressable>
            )}

            {communityTab === 'moments' && communityComposer !== 'moments' && (
              <Pressable
                onPress={() => {
                  setMomentCaption('');
                  setSpoilerDraft(false);
                  setCommunityComposer('moments');
                }}
                style={styles.communityCreate}>
                <Text style={styles.communityCreateText}>+ Create Moment</Text>
              </Pressable>
            )}

            {communityComposer === 'reviews' && episodeOverlay && (
              <>
                <Text style={styles.episodeModalRating}>
                  Your rating · {overlayUserRating} / 10
                </Text>
                <TextInput
                  multiline
                  onChangeText={setReviewDraft}
                  placeholder="Write your review"
                  placeholderTextColor="rgba(255,255,255,0.38)"
                  style={styles.episodeModalInput}
                  value={reviewDraft}
                />
                <View style={styles.spoilerRow}>
                  <Text style={styles.spoilerText}>Contains spoilers</Text>
                  <Switch
                    onValueChange={setSpoilerDraft}
                    thumbColor="#fff"
                    trackColor={{ false: '#3A3740', true: theme.colors.accent }}
                    value={spoilerDraft}
                  />
                </View>
                <Pressable
                  disabled={!reviewDraft.trim()}
                  onPress={() => {
                    setReviewsByEpisode((current) => ({
                      ...current,
                      [episodeOverlay.episodeId]: [
                        ...(current[episodeOverlay.episodeId] ?? []),
                        {
                          rating: overlayUserRating,
                          spoiler: spoilerDraft,
                          text: reviewDraft.trim(),
                        },
                      ],
                    }));
                    setCommunityComposer(null);
                  }}
                  style={[
                    styles.episodeModalPost,
                    !reviewDraft.trim() && styles.episodeModalPostDisabled,
                  ]}>
                  <Text style={styles.episodeModalPostText}>Post</Text>
                </Pressable>
              </>
            )}

            {communityComposer === 'moments' && episodeOverlay && (
              <>
                <Pressable style={styles.addImagesButton}>
                  <Text style={styles.addImagesText}>＋ Add image / images</Text>
                </Pressable>
                <TextInput
                  onChangeText={setMomentCaption}
                  placeholder="Caption"
                  placeholderTextColor="rgba(255,255,255,0.38)"
                  style={styles.episodeModalInput}
                  value={momentCaption}
                />
                <View style={styles.spoilerRow}>
                  <Text style={styles.spoilerText}>Contains spoilers</Text>
                  <Switch
                    onValueChange={setSpoilerDraft}
                    thumbColor="#fff"
                    trackColor={{ false: '#3A3740', true: theme.colors.accent }}
                    value={spoilerDraft}
                  />
                </View>
                <Pressable
                  onPress={() => {
                    setMomentsByEpisode((current) => ({
                      ...current,
                      [episodeOverlay.episodeId]: [
                        ...(current[episodeOverlay.episodeId] ?? []),
                        { caption: momentCaption.trim(), spoiler: spoilerDraft },
                      ],
                    }));
                    setCommunityComposer(null);
                  }}
                  style={styles.episodeModalPost}>
                  <Text style={styles.episodeModalPostText}>Post</Text>
                </Pressable>
              </>
            )}

            {communityTab === 'reviews' && communityComposer === null && episodeOverlay && (
              <ScrollView style={styles.episodeModalList}>
                {(reviewsByEpisode[episodeOverlay.episodeId] ?? []).length ? (
                  reviewsByEpisode[episodeOverlay.episodeId].map((review, index) => (
                    <View key={index} style={styles.episodeModalListItem}>
                      <Text style={styles.episodeModalListMeta}>
                        {review.rating} / 10{review.spoiler ? ' · Spoiler' : ''}
                      </Text>
                      <Text style={styles.episodeModalListText}>{review.text}</Text>
                    </View>
                  ))
                ) : (
                  <View style={styles.episodeModalEmpty}>
                    <Text style={styles.episodeModalEmptyTitle}>No reviews yet.</Text>
                    <Text style={styles.episodeModalEmptyCopy}>
                      Be the first to share your thoughts.
                    </Text>
                  </View>
                )}
              </ScrollView>
            )}

            {communityTab === 'moments' && communityComposer === null && episodeOverlay && (
              <ScrollView style={styles.episodeModalList}>
                {(momentsByEpisode[episodeOverlay.episodeId] ?? []).length ? (
                  momentsByEpisode[episodeOverlay.episodeId].map((moment, index) => (
                    <View key={index} style={styles.episodeModalListItem}>
                      <View style={styles.momentImagePlaceholder} />
                      <Text style={styles.episodeModalListText}>
                        {moment.caption || 'Moment'}
                        {moment.spoiler ? ' · Spoiler' : ''}
                      </Text>
                    </View>
                  ))
                ) : (
                  <View style={styles.episodeModalEmpty}>
                    <Text style={styles.episodeModalEmptyTitle}>No moments yet.</Text>
                    <Text style={styles.episodeModalEmptyCopy}>
                      Share the first moment from this episode.
                    </Text>
                  </View>
                )}
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>

    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: '#000' },
  blackBase: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000' },
  decorativeLayer: { ...StyleSheet.absoluteFillObject, zIndex: 1, overflow: 'hidden' },
  foregroundLayer: { flex: 1, zIndex: 2, alignItems: 'center', justifyContent: 'center' },
  atmosphereCircle: { position: 'absolute', overflow: 'hidden', borderRadius: 999, opacity: 0.14 },
  circleImage: { width: '100%', height: '100%' },
  circleShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.48)' },
  panelShell: {
    borderRadius: 26,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 20 },
    elevation: 20,
  },
  purpleAmbient: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 26,
    backgroundColor: 'rgba(139,92,246,0.025)',
    shadowColor: theme.colors.accent,
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
  },
  panel: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 26,
    backgroundColor: '#08080A',
  },
  panelBackdrop: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', resizeMode: 'cover' },
  close: {
    position: 'absolute', zIndex: 5, top: 22, right: 22, width: 38, height: 38,
    borderRadius: 19, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.54)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  closeCompact: { top: 9, right: 9, width: 30, height: 30, borderRadius: 15 },
  closeText: { color: '#fff', fontSize: 25, lineHeight: 27, fontWeight: '400' },
  panelContent: { width: '48%', minHeight: '100%', paddingTop: 58, paddingLeft: 64, paddingRight: 16, paddingBottom: 42 },
  panelContentCompact: { width: '72%', paddingTop: 18, paddingLeft: 20, paddingRight: 8, paddingBottom: 18 },
  tabs: { flexDirection: 'row', alignItems: 'flex-start', gap: 30 },
  tab: { paddingBottom: 8 },
  tabText: { color: 'rgba(255,255,255,0.66)', fontSize: 14, fontWeight: '700' },
  activeTabText: { color: '#fff' },
  activeUnderline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, borderRadius: 1, backgroundColor: theme.colors.accent },
  title: { marginTop: 48, color: '#fff', fontSize: 76, lineHeight: 79, fontWeight: '900', letterSpacing: -3.2, textTransform: 'uppercase' },
  titleCompact: { marginTop: 18, fontSize: 38, lineHeight: 40, letterSpacing: -1.5 },
  logoFrame: { width: 280, maxWidth: '100%', height: 120, marginTop: 48, alignSelf: 'flex-start', justifyContent: 'center' },
  logoFrameCompact: { width: '100%', height: 58, marginTop: 18 },
  logoVisibilityGlow: { position: 'absolute', left: '8%', right: '8%', top: '18%', bottom: '18%', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.025)', shadowColor: '#FFFFFF', shadowOpacity: 0.24, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 2 },
  showLogo: { width: '100%', height: '100%', tintColor: '#FFFFFF', shadowColor: '#FFFFFF', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  logoFallbackTitle: { position: 'absolute', left: 0, right: 0, color: '#fff', fontSize: 76, lineHeight: 79, fontWeight: '900', letterSpacing: -3.2, textTransform: 'uppercase', zIndex: 1 },
  logoFallbackTitleCompact: { fontSize: 38, lineHeight: 40, letterSpacing: -1.5 },
  metadataRow: { marginTop: 12, gap: 9 },
  genres: { color: '#E8E4EC', fontSize: 14, fontWeight: '600' },
  imdbRating: { color: theme.colors.accentLight, fontSize: 14, fontWeight: '800' },
  contentSection: { marginTop: 22 },
  tabContentSection: { marginTop: 16 },
  overview: { maxWidth: 500, color: '#F0EDF3', fontSize: 15, lineHeight: 23, textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 4 },
  overviewCompact: { fontSize: 11, lineHeight: 15 },
  position: { marginTop: 26 },
  positionLabel: { color: theme.colors.accentLight, fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  positionValue: { marginTop: 8, color: '#fff', fontSize: 22, fontWeight: '800' },
  positionValueCompact: { marginTop: 4, fontSize: 15 },
  positionProgress: { marginTop: 5, color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '600' },
  trailerButton: { alignSelf: 'flex-start', marginTop: 14, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.42)', borderWidth: 1, borderColor: 'rgba(139,92,246,0.5)' },
  trailerButtonText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  seasonList: { marginBottom: 8 },
  seasonListContent: { flexGrow: 1, justifyContent: 'center' },
  seasonButton: { marginRight: 8, paddingHorizontal: 12, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.42)' },
  activeSeasonButton: { backgroundColor: theme.colors.accent },
  seasonText: { color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '800' },
  activeSeasonText: { color: '#fff' },
  episodeItem: {
    width: '100%',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.16)',
  },
  episodeFocusList: {
    height: EPISODE_FOCUS_VIEWPORT_HEIGHT,
    overflow: 'hidden',
  },
  episodeFocusItem: {
    width: '100%',
    height: EPISODE_FOCUS_ITEM_HEIGHT,
    justifyContent: 'center',
  },
  episodeRow: { minHeight: 58, width: '100%', flexDirection: 'row', alignItems: 'center' },
  episodeRowFocused: {
    borderLeftWidth: 2,
    borderLeftColor: theme.colors.accent,
    backgroundColor: 'rgba(139,92,246,0.06)',
  },
  episodeWatchedControl: {
    width: 28,
    alignSelf: 'stretch',
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  episodeWatchedCircle: { color: 'rgba(255,255,255,0.5)', fontSize: 17 },
  episodeWatchedCircleActive: { color: theme.colors.accent },
  episodeRowMain: { flex: 1, paddingVertical: 8 },
  episodeRowTitle: { flexDirection: 'row', alignItems: 'center' },
  episodeRowMeta: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  episodeMetaText: {
    flex: 1,
    marginRight: 10,
    color: 'rgba(255,255,255,0.46)',
    fontSize: 9,
    fontWeight: '600',
  },
  episodeNumber: { width: 38, color: theme.colors.accentLight, fontSize: 10, fontWeight: '900' },
  episodeNumberFocused: { color: '#FFFFFF' },
  episodeName: { flex: 1, color: '#fff', fontSize: 12, fontWeight: '600' },
  productionCompanyLogoContainer: {
    width: 32,
    height: 32,
    marginLeft: 10,
    padding: 5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(0,0,0,0.38)',
  },
  productionCompanyLogo: {
    width: '100%',
    height: '100%',
    tintColor: '#FFFFFF',
  },
  productionCompanyInitials: {
    maxWidth: '100%',
    color: 'rgba(255,255,255,0.78)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  episodeExpandedCard: {
    width: '100%',
    marginBottom: 8,
    backgroundColor: '#000',
  },
  episodeStillFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    overflow: 'hidden',
  },
  episodeStill: { width: '100%', height: '100%' },
  episodeStillPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#121116',
  },
  episodeExpandedInfo: {
    marginTop: -30,
    paddingTop: 36,
    paddingHorizontal: 0,
    paddingBottom: 15,
    alignItems: 'center',
    backgroundColor: '#000',
  },
  watchedByFriends: {
    width: '100%',
    alignItems: 'center',
  },
  watchedByFriendsLabel: {
    width: '100%',
    color: 'rgba(255,255,255,0.58)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  friendAvatarRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#000',
    backgroundColor: '#19181D',
  },
  friendAvatarOverlap: {
    marginLeft: -8,
  },
  remainingFriends: {
    marginLeft: 7,
    color: 'rgba(255,255,255,0.68)',
    fontSize: 10,
    fontWeight: '800',
  },
  noFriendsText: {
    marginTop: 7,
    color: 'rgba(255,255,255,0.38)',
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'center',
  },
  episodeKicker: {
    color: theme.colors.accentLight,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  episodeExpandedTitle: {
    marginTop: 3,
    color: '#fff',
    fontSize: 22,
    lineHeight: 25,
    fontWeight: '900',
    letterSpacing: -0.5,
    textTransform: 'uppercase',
  },
  episodeExpandedMeta: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  watchedButton: {
    alignSelf: 'flex-start',
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(139,92,246,0.16)',
  },
  watchedButtonText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.45,
  },
  watchedButtonTextActive: { color: '#C4B5FD' },
  cardShowScoreSection: {
    width: '100%',
    maxWidth: 330,
    marginTop: 15,
    alignItems: 'center',
  },
  orbitSectionLabel: {
    color: 'rgba(255,255,255,0.58)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  cardShowAverage: {
    marginTop: 5,
    color: '#fff',
    fontSize: 21,
    fontWeight: '800',
  },
  cardShowRatingCount: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.42)',
    fontSize: 9,
    fontWeight: '700',
  },
  ratingTrack: {
    width: '100%',
    maxWidth: 290,
    height: 43,
    marginTop: 14,
    justifyContent: 'center',
  },
  ratingBaseLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 27,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  ratingActiveLine: {
    position: 'absolute',
    left: 0,
    top: 27,
    height: 2,
    backgroundColor: theme.colors.accent,
    shadowColor: theme.colors.accent,
    shadowOpacity: 0.55,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 0 },
  },
  ratingLabelHit: {
    position: 'absolute',
    zIndex: 3,
    top: -2,
    width: 40,
    height: 24,
    marginLeft: -20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingTrackLabel: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 9,
    fontWeight: '800',
    textAlign: 'center',
  },
  ratingTrackLabelActive: {
    color: theme.colors.accentLight,
    textShadowColor: 'rgba(139,92,246,0.7)',
    textShadowRadius: 5,
  },
  ratingDistributionTooltip: {
    position: 'absolute',
    zIndex: 6,
    bottom: 25,
    width: 94,
    paddingVertical: 7,
    alignItems: 'center',
    backgroundColor: '#15121B',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(196,181,253,0.32)',
  },
  ratingTooltipScore: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
  },
  ratingTooltipText: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.55)',
    fontSize: 8,
    fontWeight: '700',
  },
  ratingDiamond: {
    position: 'absolute',
    top: 23,
    width: 9,
    height: 9,
    marginLeft: -5,
    transform: [{ rotate: '45deg' }],
    backgroundColor: theme.colors.accent,
    shadowColor: theme.colors.accent,
    shadowOpacity: 0.8,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 3,
  },
  reviewsEntry: {
    width: '100%',
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewsEntryText: {
    color: 'rgba(255,255,255,0.74)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  reviewsEntryChevron: {
    marginLeft: 8,
    color: theme.colors.accentLight,
    fontSize: 18,
    lineHeight: 18,
  },
  communityLabel: {
    marginTop: 18,
    color: 'rgba(255,255,255,0.58)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  communityEntry: {
    width: '100%',
    marginTop: 8,
    paddingVertical: 11,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.045)',
  },
  communityCopy: { flex: 1 },
  communityTitle: { color: '#fff', fontSize: 12, fontWeight: '800' },
  communitySubtitle: {
    marginTop: 3,
    color: 'rgba(255,255,255,0.46)',
    fontSize: 9,
    fontWeight: '600',
  },
  communityChevron: {
    marginLeft: 12,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 22,
    fontWeight: '300',
  },
  episodeModalScrim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.82)',
  },
  episodeModalSheet: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '82%',
    padding: 22,
    borderRadius: 22,
    backgroundColor: '#111014',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 18 },
    elevation: 24,
  },
  episodeModalTitle: { color: '#fff', fontSize: 18, fontWeight: '900' },
  communityTabs: {
    marginTop: 18,
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  communityTab: { marginRight: 24, paddingBottom: 9 },
  communityTabActive: { borderBottomWidth: 2, borderBottomColor: theme.colors.accent },
  communityTabText: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  communityTabTextActive: { color: '#fff' },
  communityCreate: {
    alignSelf: 'flex-start',
    marginTop: 17,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 999,
    backgroundColor: 'rgba(139,92,246,0.16)',
  },
  communityCreateText: { color: '#C4B5FD', fontSize: 10, fontWeight: '900' },
  episodeModalRating: {
    marginTop: 8,
    color: theme.colors.accentLight,
    fontSize: 11,
    fontWeight: '800',
  },
  episodeModalInput: {
    minHeight: 96,
    marginTop: 18,
    padding: 13,
    color: '#fff',
    fontSize: 13,
    textAlignVertical: 'top',
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  spoilerRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spoilerText: { color: 'rgba(255,255,255,0.78)', fontSize: 12, fontWeight: '700' },
  episodeModalPost: {
    height: 42,
    marginTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: theme.colors.accent,
  },
  episodeModalPostDisabled: { opacity: 0.42 },
  episodeModalPostText: { color: '#fff', fontSize: 12, fontWeight: '900' },
  addImagesButton: {
    height: 86,
    marginTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  addImagesText: { color: theme.colors.accentLight, fontSize: 12, fontWeight: '800' },
  episodeModalList: { marginTop: 16 },
  episodeModalListItem: {
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  episodeModalListMeta: { color: theme.colors.accentLight, fontSize: 10, fontWeight: '800' },
  episodeModalListText: { marginTop: 5, color: '#fff', fontSize: 12, lineHeight: 18 },
  episodeModalEmpty: { paddingVertical: 30 },
  episodeModalEmptyTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  episodeModalEmptyCopy: {
    marginTop: 6,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    lineHeight: 16,
  },
  momentImagePlaceholder: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  emptyText: { paddingVertical: 16, color: 'rgba(255,255,255,0.62)', fontSize: 12 },
  castCard: { width: 82, marginRight: 10 },
  castImage: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#1A191F' },
  castImageFallback: { width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,255,255,0.13)' },
  castName: { marginTop: 6, color: '#fff', fontSize: 10, fontWeight: '800' },
  characterName: { marginTop: 2, color: 'rgba(255,255,255,0.58)', fontSize: 8 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#050506' },
  missingText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  missingAction: { marginTop: 15, color: theme.colors.accentLight, fontSize: 13, fontWeight: '700' },
});
