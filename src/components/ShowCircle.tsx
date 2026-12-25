import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { theme } from '@/constants/theme';

type ShowCircleProps = {
  title: string;
  image: string;
  progress?: number;
  onPress?: () => void;
};

const RING_SIZE = 62;
const RING_CENTER = RING_SIZE / 2;
const RING_RADIUS = 29;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function ShowCircle({ title, image, progress, onPress }: ShowCircleProps) {
  const rawProgress = progress ?? 0;
  const normalizedProgress = rawProgress > 1 ? rawProgress / 100 : rawProgress;
  const clampedProgress = Math.max(0, Math.min(1, normalizedProgress));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clampedProgress);

  return (
    <Pressable
      accessibilityLabel={`Open ${title} episode tracking`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}>
      <View style={styles.ring}>
        <Svg height={RING_SIZE} style={styles.progressRing} width={RING_SIZE}>
          <Circle
            cx={RING_CENTER}
            cy={RING_CENTER}
            fill="none"
            r={RING_RADIUS}
            stroke="#292530"
            strokeWidth={3.2}
          />
          {clampedProgress > 0 && (
            <>
              <Circle
                cx={RING_CENTER}
                cy={RING_CENTER}
                fill="none"
                r={RING_RADIUS}
                stroke={theme.colors.accent}
                strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                strokeOpacity={0.24}
                strokeWidth={6}
                transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
              />
              <Circle
                cx={RING_CENTER}
                cy={RING_CENTER}
                fill="none"
                r={RING_RADIUS}
                stroke={theme.colors.accent}
                strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                strokeWidth={3.2}
                transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
              />
            </>
          )}
        </Svg>
        <Image source={image ? { uri: image } : undefined} style={styles.image} />
      </View>
      <Text numberOfLines={1} style={styles.title}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 70,
    alignItems: 'center',
    marginRight: 4,
  },
  pressed: {
    opacity: 0.78,
  },
  ring: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 31,
    backgroundColor: '#0E0E10',
  },
  progressRing: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  image: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: theme.colors.surfaceRaised,
  },
  title: {
    maxWidth: 68,
    marginTop: 7,
    color: theme.colors.textSecondary,
    fontSize: 11,
    textAlign: 'center',
  },
});
