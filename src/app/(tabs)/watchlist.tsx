import { Link, router } from 'expo-router';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { styles, openShow } from '@/components/Library';
import { ShowCircle } from '@/components/ShowCircle';
import { WatchListCarousel } from '@/components/WatchListCarousel';
import { WatchListHeaderBackground } from '@/components/WatchListHeaderBackground';
import { theme } from '@/constants/theme';
import { watchListLayout as layout } from '@/constants/watchListLayout';
import { useTracking } from '@/store/tracking-store';

export default function WatchList() {
  const { shows, isHydrated } = useTracking();
  const current = shows.filter((show) => show.status === 'WATCHING');
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const viewportWidth = width - insets.left - insets.right;
  const barSpace = layout.barHeight + layout.barBottomGap + insets.bottom;
  // Keep the full card, its glow and the tracking controls above the bar.
  const available = height - barSpace - insets.top;
  const headerHeight = Math.min(layout.headerHeight, Math.max(60, available - 510));

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <WatchListHeaderBackground height={headerHeight + insets.top} />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        style={{
          marginLeft: insets.left,
          marginRight: insets.right,
          marginBottom: barSpace,
        }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
      >
        {!isHydrated ? (
          <ActivityIndicator />
        ) : shows.length === 0 ? (
          <View
            style={[styles.panel, { marginHorizontal: theme.spacing.page }]}
          >
            <Text style={styles.title}>Your watch list is empty</Text>
            <Text style={styles.note}>
              Add a series to start tracking episodes.
            </Text>
            <Link style={styles.action} href="/search">
              Search shows →
            </Link>
          </View>
        ) : (
          <>
            <WatchListCarousel
              key={viewportWidth}
              shows={shows}
              viewportWidth={viewportWidth}
              cardWidth={Math.round(viewportWidth * layout.cardWidthRatio)}
              onOpen={openShow}
            />
            {current.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={{
                  flexGrow: 1,
                  justifyContent: 'center',
                  paddingHorizontal: theme.spacing.page,
                  paddingBottom: theme.spacing.page,
                }}
              >
                {current.map((show) => (
                  <ShowCircle
                    key={show.id}
                    title={show.title}
                    image={show.posterPath}
                    progress={show.progress}
                    onPress={() =>
                      router.push({
                        pathname: '/show/[id]/progress',
                        params: { id: show.id },
                      })
                    }
                  />
                ))}
              </ScrollView>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
