import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TextInput } from 'react-native';
import { Page, Row, styles, openShow } from '@/components/Library';
import { theme } from '@/constants/theme';
import {
  getTrendingTv,
  searchTv,
  tmdbImage,
  TmdbTvSummary,
} from '@/services/tmdb';
import { useTracking } from '@/store/tracking-store';

export default function Search() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TmdbTvSummary[] | null>();
  const { saveShow, getShow, isHydrated } = useTracking();
  const term = query.trim();
  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      async () => {
        const page = await (term ? searchTv(term) : getTrendingTv());
        if (active) setResults(page?.results ?? null);
      },
      term ? 300 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term]);

  return (
    <Page title="Search">
      <TextInput
        accessibilityLabel="Search series"
        style={styles.input}
        value={query}
        onChangeText={(value) => {
          if (value.trim() !== term) setResults(undefined);
          setQuery(value);
        }}
        placeholder="Search TV shows"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        placeholderTextColor={theme.colors.textSecondary}
      />
      {!isHydrated || results === undefined ? (
        <ActivityIndicator color={theme.colors.accent} />
      ) : (
        <FlatList
          keyboardShouldPersistTaps="handled"
          data={results ?? []}
          keyExtractor={(item) => String(item.id)}
          ListEmptyComponent={
            <Text style={styles.note}>
              {results
                ? 'No matching shows.'
                : 'Cannot reach TMDB. Check your connection and API configuration.'}
            </Text>
          }
          renderItem={({ item }) => {
            const id = String(item.id);
            const saved = getShow(id);
            return (
              <Row
                title={item.name}
                image={tmdbImage(item.poster_path, 'w185')}
                detail={item.first_air_date?.slice(0, 4) || 'TV series'}
                action={saved ? 'Open' : '+ Add'}
                onPress={() => (saved ? openShow(id) : saveShow(item))}
              />
            );
          }}
        />
      )}
    </Page>
  );
}
