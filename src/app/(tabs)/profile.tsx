import { ScrollView, Text, View } from 'react-native';
import { Page, styles } from '@/components/Library';
import { useTracking } from '@/store/tracking-store';

export default function Profile() {
  const { shows, isHydrated } = useTracking();
  const stats = [
    ['Watch List', shows.length],
    ['Watching', shows.filter((s) => s.status === 'WATCHING').length],
    ['Completed', shows.filter((s) => s.status === 'COMPLETED').length],
    [
      'Episodes watched',
      shows.reduce((sum, s) => sum + s.watchedEpisodesCount, 0),
    ],
  ];
  return (
    <Page title="Profile">
      <ScrollView>
        <View style={styles.panel}>
          <Text style={styles.title}>Guest</Text>
          <Text style={styles.note}>
            Your watch list and progress are stored on this device.
          </Text>
        </View>
        {stats.map(([label, value]) => (
          <View
            key={label}
            style={[
              styles.row,
              { padding: 20, justifyContent: 'space-between' },
            ]}
          >
            <Text style={styles.title}>{label}</Text>
            <Text style={styles.action}>{isHydrated ? value : '—'}</Text>
          </View>
        ))}
      </ScrollView>
    </Page>
  );
}
