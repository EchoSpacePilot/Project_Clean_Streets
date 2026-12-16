import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import UserIcon from 'react-native-heroicons/solid/UserIcon';
import ViewfinderCircleIcon from 'react-native-heroicons/outline/ViewfinderCircleIcon';
import ArrowsPointingOutIcon from 'react-native-heroicons/outline/ArrowsPointingOutIcon';
import { distanceMeters, type Cleanup } from '@clean-streets/contracts';
import { colors, shadow, type } from '../../components/identity';
import CleanupMap from '../../components/CleanupMap';
import type { Point } from '../../components/mapTypes';
import NearbySheet, { useNearbySheet } from '../../components/NearbySheet';
import { api, demoMode } from '../../lib/api';
import { useSession } from '../../lib/session';

function Wordmark() {
  return (
    <View style={styles.brand} accessibilityLabel="Clean Streets">
      <Svg width={31} height={30} viewBox="0 0 32 30">
        <Path
          fill={colors.orange}
          d="M1 22 8 8h5L6 22zm8 0L16 8h5l-7 14zm8 0 4-8h5l-4 8z"
        />
        <Path
          fill="white"
          d="M26 1c.9 4.2 1.8 5.2 6 6-4.2.9-5.1 1.8-6 6-.9-4.2-1.8-5.1-6-6 4.2-.8 5.1-1.8 6-6Z"
        />
      </Svg>
      <Text style={styles.brandText}>cleanstreets</Text>
    </View>
  );
}

export default function Discover() {
  const { session, actor, viewer, error: sessionError } = useSession();
  const [items, setItems] = useState<Cleanup[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const [location, setLocation] = useState<Point>();
  const [message, setMessage] = useState('');
  const [camera, setCamera] = useState<{
    focus: 'spots' | 'location';
    request: number;
  }>({ focus: 'spots', request: 0 });
  const { top } = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [height, setHeight] = useState(window.height - 66);
  const revision = useRef(0);

  const load = useCallback(async () => {
    const current = ++revision.current;
    setBusy(true);
    try {
      const list = await api<Cleanup[]>('cleanups', session, actor);
      if (current !== revision.current) return;
      setItems(list);
      setError('');
    } catch (e) {
      if (current === revision.current)
        setError(
          e instanceof Error
            ? e.message
            : 'Sammelstellen konnten nicht geladen werden.',
        );
    } finally {
      if (current === revision.current) setBusy(false);
    }
  }, [session, actor]);
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        revision.current++;
      };
    }, [load]),
  );
  const nearby = useMemo(() => {
    const places = items.filter(
      (c) => c.status !== 'approved' && c.status !== 'rejected',
    );
    return location
      ? places.sort(
          (a, b) => distanceMeters(location, a) - distanceMeters(location, b),
        )
      : places;
  }, [items, location]);

  function center(focus: 'spots' | 'location') {
    setMessage('');
    setCamera((prev) => ({ focus, request: prev.request + 1 }));
  }
  async function locate() {
    setMessage('');
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setMessage(
          'Standortzugriff abgelehnt. Du kannst die Karte frei bewegen.',
        );
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation({ latitude: coords.latitude, longitude: coords.longitude });
      center('location');
    } catch {
      setMessage('Standort nicht verfügbar. Du kannst die Karte frei bewegen.');
    } finally {
      setLocating(false);
    }
  }
  const panel = useNearbySheet(height - top);
  const expanded = panel.position === 'open';
  const mapTop = top + 14;
  const attribution =
    Platform.OS === 'web' || !!process.env.EXPO_PUBLIC_OSM_TILE_URL;
  return (
    <View
      style={styles.screen}
      onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
    >
      <CleanupMap
        cleanups={items}
        onSelect={(id) => router.push(`/cleanup/${id}`)}
        discovery={{
          ...camera,
          top: mapTop,
          bottom: panel.target,
          location,
          onBackground: () => {
            setMessage('');
            panel.setPosition('closed');
          },
        }}
      />
      <View pointerEvents="box-none" style={[styles.topBar, { top: mapTop }]}>
        <Wordmark />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            viewer ? 'Profil von ' + viewer.displayName : 'Gastprofil'
          }
          onPress={() => router.push('/(tabs)/profile')}
          style={styles.circle}
        >
          {viewer ? (
            <Text style={styles.initial}>
              {viewer.displayName.slice(0, 1).toUpperCase()}
            </Text>
          ) : (
            <UserIcon color={colors.ink} size={22} />
          )}
        </Pressable>
      </View>
      <NearbySheet
        items={nearby}
        busy={busy}
        error={error || sessionError || ''}
        panel={panel}
        onRefresh={() => {
          void load();
        }}
        onReport={() => router.push(viewer ? '/report' : '/login?next=report')}
        onSelect={(id) => router.push(`/cleanup/${id}`)}
      >
        {!expanded && (
          <View style={styles.controlBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Alle Orte auf der Karte zeigen"
              style={styles.control}
              onPress={() => center('spots')}
            >
              <ArrowsPointingOutIcon
                size={21}
                color={colors.ink}
                strokeWidth={2}
              />
            </Pressable>
            <View style={styles.rule} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Meinen Standort anzeigen"
              disabled={locating}
              style={styles.control}
              onPress={() => void locate()}
            >
              {locating ? (
                <ActivityIndicator color={colors.ink} />
              ) : (
                <ViewfinderCircleIcon
                  color={colors.ink}
                  size={25}
                  strokeWidth={2}
                />
              )}
            </Pressable>
          </View>
        )}
        {!!message && !expanded && (
          <Pressable
            style={styles.message}
            accessibilityRole="button"
            onPress={() => setMessage('')}
          >
            <Text style={styles.messageText} accessibilityLiveRegion="polite">
              {message}
            </Text>
          </Pressable>
        )}
        <View
          style={[styles.creditLine, Platform.OS !== 'web' && { bottom: 32 }]}
        >
          {demoMode && <Text style={styles.demo}>DEMO</Text>}
          {attribution && (
            <Text
              style={styles.credit}
              accessibilityRole="link"
              onPress={() =>
                void Linking.openURL('https://www.openstreetmap.org/copyright')
              }
            >
              © OpenStreetMap-Mitwirkende
            </Text>
          )}
        </View>
      </NearbySheet>
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E9EBED', overflow: 'hidden' },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    borderRadius: 26,
    height: 46,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 17,
    gap: 6,
    boxShadow: shadow,
  },
  brandText: {
    fontFamily: type.logo,
    color: 'white',
    fontSize: 21,
    letterSpacing: -1.35,
  },
  initial: { fontFamily: type.title, fontSize: 19, color: colors.ink },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    borderRadius: 24,
    width: 46,
    height: 46,
    boxShadow: shadow,
  },
  controlBar: {
    position: 'absolute',
    right: 16,
    bottom: 14,
    borderRadius: 23,
    backgroundColor: 'white',
    boxShadow: shadow,
    alignItems: 'center',
  },
  control: {
    height: 46,
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rule: { width: 26, height: 1, backgroundColor: colors.line },
  creditLine: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,.92)',
  },
  demo: {
    color: colors.ink,
    letterSpacing: 0.6,
    fontSize: 10,
    fontFamily: type.title,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: '#E5EAF0',
  },
  credit: {
    fontSize: 11,
    color: colors.ink,
    paddingHorizontal: 6,
    paddingVertical: 3,
    fontFamily: type.body,
  },
  message: {
    position: 'absolute',
    left: 12,
    right: 80,
    bottom: 36,
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 16,
    boxShadow: shadow,
  },
  messageText: { fontFamily: type.body, fontSize: 14, color: colors.ink },
});
