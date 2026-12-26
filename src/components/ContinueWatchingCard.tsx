import { ImageBackground, Platform, Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { theme } from '@/constants/theme';

export type CarouselShow = {
  id: string;
  title: string;
  image: string;
};

export function ContinueWatchingCard({
  show,
  index,
  itemWidth,
  scrollX,
  width,
  onPress,
}: {
  show: CarouselShow;
  index: number;
  itemWidth: number;
  scrollX: SharedValue<number>;
  width: number;
  onPress?: () => void;
}) {
  const animatedCardStyle = useAnimatedStyle(() => {
    const position = (scrollX.value - index * itemWidth) / itemWidth;
    const distance = Math.abs(position);

    const shadowOpacity = interpolate(
      position,
      [-1, -0.58, -0.24, 0, 0.24, 0.58, 1],
      [0, 0.05, 0.42, 0.72, 0.42, 0.05, 0],
      Extrapolation.CLAMP,
    );
    const shadowRadius = interpolate(
      position,
      [-1, -0.52, -0.2, 0, 0.2, 0.52, 1],
      [0, 3, 9, 15, 9, 3, 0],
      Extrapolation.CLAMP,
    );

    return {
      borderWidth: interpolate(distance, [0, 0.3, 1], [1.5, 1, 0.6], Extrapolation.CLAMP),
      borderColor: interpolateColor(
        distance,
        [0, 0.28, 0.7, 1],
        [
          '#F5F1FF',
          'rgba(205, 188, 255, 0.54)',
          'rgba(139, 92, 246, 0.08)',
          'rgba(139, 92, 246, 0)',
        ],
      ),
      opacity: interpolate(
        position,
        [-1, -0.55, -0.22, 0, 0.22, 0.55, 1],
        [0.62, 0.8, 0.96, 1, 0.96, 0.8, 0.62],
        Extrapolation.CLAMP,
      ),
      zIndex: interpolate(
        position,
        [-1, -0.35, 0, 0.35, 1],
        [1, 5, 12, 5, 1],
        Extrapolation.CLAMP,
      ),
      ...(Platform.OS === 'web'
        ? { boxShadow: `0 0 ${shadowRadius}px rgba(139, 92, 246, ${shadowOpacity})` }
        : { shadowOpacity, shadowRadius }),
      elevation: interpolate(
        position,
        [-1, -0.45, 0, 0.45, 1],
        [0, 3, 14, 3, 0],
        Extrapolation.CLAMP,
      ),
      transform: [
        { perspective: 1000 },
        {
          translateX: interpolate(
            position,
            [-1, -0.5, 0, 0.5, 1],
            [7, 4, 0, -4, -7],
            Extrapolation.CLAMP,
          ),
        },
        {
          translateY: interpolate(
            position,
            [-1, -0.5, -0.2, 0, 0.2, 0.5, 1],
            [10, 6, 2, 0, 2, 6, 10],
            Extrapolation.CLAMP,
          ),
        },
        {
          scale: interpolate(
            position,
            [-1, -0.58, -0.24, 0, 0.24, 0.58, 1],
            [0.88, 0.93, 0.98, 1, 0.98, 0.93, 0.88],
            Extrapolation.CLAMP,
          ),
        },
        {
          rotateY: `${interpolate(
            position,
            [-1, -0.55, -0.22, 0, 0.22, 0.55, 1],
            [-10, -5.5, -1.8, 0, 1.8, 5.5, 10],
            Extrapolation.CLAMP,
          )}deg`,
        },
      ],
    };
  });

  const animatedDetailsStyle = useAnimatedStyle(() => {
    const position = (scrollX.value - index * itemWidth) / itemWidth;

    return {
      opacity: interpolate(
        position,
        [-1, -0.5, -0.2, 0, 0.2, 0.5, 1],
        [0.38, 0.58, 0.92, 1, 0.92, 0.58, 0.38],
        Extrapolation.CLAMP,
      ),
      transform: [
        {
          translateY: interpolate(
            position,
            [-1, -0.5, -0.2, 0, 0.2, 0.5, 1],
            [8, 4, 1, 0, 1, 4, 8],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });

  return (
    <Animated.View style={[styles.shadow, { width }, animatedCardStyle]}>
      <Pressable
        accessibilityLabel={`Open ${show.title} details`}
        accessibilityRole="button"
        onPress={onPress}
        style={styles.pressable}>
        <ImageBackground
          source={show.image ? { uri: show.image } : undefined}
          imageStyle={styles.image}
          style={styles.card}>
          <Animated.View style={[styles.content, animatedDetailsStyle]}>
            <Text numberOfLines={2} style={styles.title}>
              {show.title}
            </Text>
          </Animated.View>
        </ImageBackground>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    height: 350,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.surface,
    shadowColor: theme.colors.accent,
    shadowOffset: { width: 0, height: 0 },
  },
  card: {
    flex: 1,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    borderRadius: theme.radius.card - 2,
    backgroundColor: theme.colors.surfaceRaised,
  },
  pressable: {
    flex: 1,
  },
  image: {
    borderRadius: theme.radius.card - 2,
  },
  content: {
    paddingHorizontal: 17,
    paddingBottom: 20,
  },
  title: {
    color: theme.colors.text,
    fontSize: 25,
    lineHeight: 26,
    fontWeight: '900',
    letterSpacing: -1.2,
    textAlign: 'center',
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 8,
  },
});
