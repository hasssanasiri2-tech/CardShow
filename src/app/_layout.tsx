import { DarkTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { theme } from '@/constants/theme';
import { TrackingProvider } from '@/store/tracking-store';

const cardshowTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: theme.colors.accent,
    background: theme.colors.background,
    card: theme.colors.surface,
    border: theme.colors.border,
    text: theme.colors.text,
  },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={cardshowTheme}>
      <TrackingProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="show/[id]"
            options={{ gestureEnabled: false, headerShown: false }}
          />
          <Stack.Screen
            name="show/[id]/progress"
            options={{ gestureEnabled: false, headerShown: false }}
          />
          <Stack.Screen
            name="show/[id]/focus"
            options={{
              animation: 'fade',
              contentStyle: { backgroundColor: 'transparent' },
              gestureEnabled: false,
              headerShown: false,
              presentation: 'transparentModal',
            }}
          />
        </Stack>
      </TrackingProvider>
    </ThemeProvider>
  );
}
