import type { PropsWithChildren } from 'react';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@/constants/theme';
import { sampleMode } from '@/services/samples';
import { ProgressBar } from './ProgressBar';

const c = theme.colors;
export function Page({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.page}>
      <View style={styles.header}>
        <Text style={styles.brand}>CARDSHOW</Text>
        {sampleMode && <Text style={styles.note}>Sample library</Text>}
      </View>
      <Text style={styles.heading}>{title}</Text>
      {children}
    </SafeAreaView>
  );
}

export function openShow(id: string) {
  router.push({ pathname: '/show/[id]/focus', params: { id } });
}

type RowProps = {
  image?: string | null;
  title: string;
  detail: string;
  action: string;
  progress?: number;
  onPress: () => void;
};
export function Row({
  image,
  title,
  detail,
  action,
  progress,
  onPress,
}: RowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action + ' ' + title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      {image ? (
        <Image source={{ uri: image }} style={styles.poster} />
      ) : (
        <View style={styles.poster} />
      )}
      <View style={{ flex: 1, gap: 7 }}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.note}>{detail}</Text>
        {progress !== undefined && <ProgressBar progress={progress * 100} />}
      </View>
      <Text style={styles.action}>{action}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.background, paddingHorizontal: 20 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  brand: {
    color: c.accentLight,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 3,
  },
  heading: {
    fontSize: 35,
    fontWeight: '800',
    color: c.text,
    marginVertical: 16,
    letterSpacing: -1,
  },
  title: { fontSize: 17, fontWeight: '700', color: c.text },
  note: { color: c.textSecondary, fontSize: 14, lineHeight: 20 },
  action: { color: c.accentLight, fontWeight: '700', fontSize: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 14,
    backgroundColor: c.surface,
    borderRadius: 22,
    marginBottom: 12,
  },
  poster: {
    width: 58,
    height: 86,
    borderRadius: 13,
    backgroundColor: c.surfaceRaised,
  },
  panel: {
    padding: 22,
    borderRadius: 22,
    backgroundColor: c.surface,
    gap: 12,
    marginBottom: 16,
  },
  input: {
    color: c.text,
    fontSize: 17,
    padding: 16,
    backgroundColor: c.surfaceRaised,
    borderRadius: 18,
    marginBottom: 18,
  },
});
