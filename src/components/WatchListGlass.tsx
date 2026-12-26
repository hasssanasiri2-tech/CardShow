import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { StyleSheet, View } from 'react-native';
import { theme } from '@/constants/theme';

export function WatchListGlass() {
  if (isLiquidGlassAvailable()) {
    return <GlassView colorScheme="dark" style={styles.glass} />;
  }
  return <View style={[styles.glass, styles.fallback]} />;
}

const styles = StyleSheet.create({
  glass: {
    ...StyleSheet.absoluteFill,
    borderRadius: theme.radius.card,
    overflow: 'hidden',
  },
  fallback: {
    backgroundColor: theme.colors.surface + 'CC',
    borderColor: theme.colors.border,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
