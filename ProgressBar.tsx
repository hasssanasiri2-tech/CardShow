import { StyleSheet, View } from 'react-native';

import { theme } from '@/constants/theme';

export function ProgressBar({ progress }: { progress: number }) {
  const safeProgress = Math.max(0, Math.min(progress, 100));

  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${safeProgress}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 5,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: theme.colors.progressTrack,
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: theme.colors.text,
  },
});
