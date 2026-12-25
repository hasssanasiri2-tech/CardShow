import { Link, router } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Page, Row, styles, openShow } from '@/components/Library';
import { ShowCircle } from '@/components/ShowCircle';
import { useTracking } from '@/store/tracking-store';

export default function WatchList() {
  const { shows, isHydrated } = useTracking();
  const current = shows.filter((show) => show.status === 'WATCHING');
  return (
    <Page title="Watch List">
      {!isHydrated ? (
        <ActivityIndicator />
      ) : (
        <FlatList
          data={shows}
          ListHeaderComponent={
            current.length ? (
              <View style={{ gap: 12, marginBottom: 20 }}>
                <Text style={styles.title}>Continue watching</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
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
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.panel}>
              <Text style={styles.title}>Your watch list is empty</Text>
              <Text style={styles.note}>
                Add a series to start tracking episodes.
              </Text>
              <Link style={styles.action} href="/search">
                Search shows →
              </Link>
            </View>
          }
          renderItem={({ item }) => (
            <Row
              image={item.posterPath}
              title={item.title}
              detail={
                item.status === 'COMPLETED'
                  ? 'Completed'
                  : item.watchedEpisodesCount
                    ? item.watchedEpisodesCount +
                      ' / ' +
                      (item.totalEpisodesCount || '—') +
                      ' episodes'
                    : 'Plan to watch'
              }
              progress={item.progress}
              action="Open"
              onPress={() => openShow(item.id)}
            />
          )}
        />
      )}
    </Page>
  );
}
