import { Tabs } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { theme } from '@/constants/theme';

const paths = {
  search: 'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  watchlist: 'M5 5q0-2 2-2h10q2 0 2 2v16l-7-5-7 5z',
  profile: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
};

export const unstable_settings = { anchor: 'watchlist' };

export default function TabLayout() {
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.accent,
        tabBarInactiveTintColor: theme.colors.textSecondary,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
        },
        tabBarIcon: ({ color }) => (
          <Svg width={24} height={24} viewBox="0 0 24 24">
            <Path
              d={paths[route.name as keyof typeof paths]}
              stroke={color}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        ),
      })}
    >
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="watchlist" options={{ title: 'Watch List' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
