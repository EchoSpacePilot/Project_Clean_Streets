import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../lib/session';
import { colors } from '../components/ui';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.ink,
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="cleanup/[id]"
            options={{ title: 'Sammelstelle' }}
          />
          <Stack.Screen
            name="report"
            options={{ title: 'Neue Meldung', presentation: 'modal' }}
          />
          <Stack.Screen
            name="submit/[id]"
            options={{ title: 'Nachweis einreichen' }}
          />
          <Stack.Screen name="login" options={{ title: 'Willkommen' }} />
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
