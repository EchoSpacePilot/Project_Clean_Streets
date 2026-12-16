import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../lib/session';
import { colors, fonts, type } from '../components/identity';

export default function RootLayout() {
  const [ready, error] = useFonts(fonts);
  if (!ready && !error) return null;
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.ink,
            headerTitleStyle: { fontFamily: type.title },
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
