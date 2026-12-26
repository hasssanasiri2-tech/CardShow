import { Platform, View } from 'react-native';
import { theme } from '@/constants/theme';
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import type { TrackedShow } from '@/types/tracking';
import { ContinueWatchingCard } from './ContinueWatchingCard';

type Props = {
  shows: TrackedShow[];
  viewportWidth: number;
  cardWidth: number;
  onOpen: (id: string) => void;
};

export function WatchListCarousel({
  shows,
  viewportWidth,
  cardWidth,
  onOpen,
}: Props) {
  const scrollX = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.set(event.contentOffset.x);
  });

  return (
    <Animated.FlatList
      horizontal
      style={{
        flexGrow: 0,
        ...(Platform.OS === 'web' && { scrollSnapType: 'x mandatory' }),
      }}
      data={shows}
      keyExtractor={(show) => show.id}
      showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{
        paddingVertical: theme.spacing.section,
        paddingHorizontal: (viewportWidth - cardWidth) / 2,
        alignItems: 'center',
      }}
      snapToInterval={cardWidth}
      decelerationRate="fast"
      disableIntervalMomentum
      scrollEventThrottle={16}
      onScroll={onScroll}
      renderItem={({ item, index }) => (
        <View
          style={{
            width: cardWidth,
            ...(Platform.OS === 'web' && { scrollSnapAlign: 'center' }),
          }}
        >
          <ContinueWatchingCard
            show={{ id: item.id, title: item.title, image: item.posterPath }}
            index={index}
            width={cardWidth}
            itemWidth={cardWidth}
            scrollX={scrollX}
            onPress={() => onOpen(item.id)}
          />
        </View>
      )}
    />
  );
}
