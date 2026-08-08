import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '@/constants/theme';
import { getTvSeason, TmdbEpisode } from '@/services/tmdb';
import { useTracking } from '@/store/tracking-store';

export default function ShowProgressScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getShow, isHydrated, toggleEpisode } = useTracking();
  const show = getShow(id);
  const [tmdbEpisodes, setTmdbEpisodes] = useState<TmdbEpisode[] | null>(null);

  useEffect(() => {
    if (!show) return;
    let active = true;
    getTvSeason(id, Math.max(1, show.currentSeason)).then((season) => {
      if (active) setTmdbEpisodes(season?.episodes ?? []);
    });
    return () => {
      active = false;
    };
  }, [id, show]);

  if (!isHydrated) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={styles.empty}>Loading episode progress…</Text>
      </SafeAreaView>
    );
  }

  if (!show) {
    return (
      <SafeAreaView style={styles.screen}>
        <Pressable
          onPress={() =>
            router.replace({
              pathname: '/show/[id]/focus',
              params: { id: String(id) },
            })
          }>
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>Show not found</Text>
      </SafeAreaView>
    );
  }

  const currentSeason = Math.max(1, show.currentSeason);
  const episodes =
    tmdbEpisodes?.map((episode) => ({
      id: String(episode.id),
      season: episode.season_number,
      episode: episode.episode_number,
      name: episode.name,
    })) ??
    Array.from({ length: show.totalEpisodesCount }, (_, index) => ({
      id: `${show.id}:S${currentSeason}E${index + 1}`,
      season: currentSeason,
      episode: index + 1,
      name: `Episode ${index + 1}`,
    }));

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          onPress={() =>
            router.replace({
              pathname: '/show/[id]/focus',
              params: { id: String(id) },
            })
          }>
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
        <Text style={styles.eyebrow}>EPISODE TRACKING</Text>
        <Text style={styles.title}>{show.title}</Text>
        <Text style={styles.position}>
          {show.currentEpisode > 0
            ? `Stopped at Season ${show.currentSeason} · Episode ${show.currentEpisode}`
            : 'Not started'}
        </Text>
      </View>

      {episodes.length === 0 ? (
        <Text style={styles.empty}>
          Episode metadata is unavailable. Your saved tracking state is preserved.
        </Text>
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={episodes}
          keyExtractor={(episode) => episode.id}
          renderItem={({ item }) => {
            const watched = show.watchedEpisodeIds.includes(item.id);
            const current =
              show.currentSeason === item.season &&
              show.currentEpisode === item.episode;

            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: watched }}
                onPress={() =>
                  toggleEpisode(show.id, item.id, {
                    season: item.season,
                    episode: item.episode,
                  })
                }
                style={({ pressed }) => [
                  styles.episodeRow,
                  current && styles.currentEpisode,
                  pressed && styles.pressed,
                ]}>
                <View>
                  <Text style={styles.episodeTitle}>{item.name}</Text>
                  {current && <Text style={styles.currentLabel}>CURRENT POSITION</Text>}
                </View>
                <View style={[styles.check, watched && styles.checkWatched]}>
                  <Text style={styles.checkText}>{watched ? '✓' : ''}</Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    paddingHorizontal: theme.spacing.page,
    paddingTop: 8,
    paddingBottom: 20,
  },
  back: {
    color: theme.colors.accentLight,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 24,
  },
  eyebrow: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  title: {
    color: theme.colors.text,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
    marginTop: 5,
  },
  position: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    marginTop: 9,
  },
  list: {
    paddingHorizontal: theme.spacing.page,
    paddingBottom: 40,
    gap: 9,
  },
  episodeRow: {
    minHeight: 66,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  currentEpisode: {
    borderColor: theme.colors.accent,
  },
  pressed: {
    opacity: 0.76,
  },
  episodeTitle: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  currentLabel: {
    color: theme.colors.accentLight,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 4,
  },
  check: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.textMuted,
  },
  checkWatched: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accent,
  },
  checkText: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '900',
  },
  empty: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    paddingHorizontal: theme.spacing.page,
  },
});
