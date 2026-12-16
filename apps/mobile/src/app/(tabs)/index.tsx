import { useCallback, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import type { Cleanup, Progress } from '@clean-streets/contracts';
import { Badge, Button, Page, colors, s } from '../../components/ui';
import CleanupMap from '../../components/CleanupMap';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';

export default function Discover() {
  const { session, actor, viewer, error: sessionError } = useSession();
  const [items, setItems] = useState<Cleanup[]>([]);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const [list, progress] = await Promise.all([
        api<Cleanup[]>('cleanups', session, actor),
        api<Progress>('progress', session, actor),
      ]);
      setItems(list);
      setCount(progress.communityCleanups);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verbindung fehlgeschlagen.');
    }
  }, [session, actor]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return (
    <Page>
      <View style={s.row}>
        <Text
          style={{
            color: colors.green,
            fontSize: 18,
            fontWeight: '800',
            letterSpacing: -0.5,
          }}
        >
          clean streets<Text style={{ color: '#9BBE44' }}>.</Text>
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)/profile')}
        >
          <Text style={{ color: colors.muted }}>
            ◎ {viewer?.displayName ?? 'Gast'}
          </Text>
        </Pressable>
      </View>
      <View style={{ gap: 8 }}>
        <Text
          style={{
            color: colors.green,
            fontWeight: '600',
            fontSize: 13,
            letterSpacing: 1.5,
          }}
        >
          KLEINE AKTION. SICHTBARER IMPACT.
        </Text>
        <Text style={s.title}>Deine Stadt.{'\n'}Ein Stück sauberer.</Text>
        <Text style={s.subtitle}>
          Finde eine Sammelstelle in Aachen und mach gemeinsam den Unterschied.
        </Text>
      </View>
      <View
        style={[
          s.row,
          { backgroundColor: colors.lime, borderRadius: 18, padding: 17 },
        ]}
      >
        <Text style={{ color: colors.ink, fontSize: 27, fontWeight: '800' }}>
          {count}
        </Text>
        <Text style={{ flex: 1, color: colors.ink, fontSize: 14 }}>
          bestätigte saubere Orte{'\n'}durch unsere Community
        </Text>
        <Text style={{ fontSize: 24 }}>✦</Text>
      </View>
      {(error || sessionError) && (
        <Text style={s.error}>{error || sessionError}</Text>
      )}
      <CleanupMap
        cleanups={items}
        onSelect={(id) => router.push(`/cleanup/${id}`)}
      />
      <View style={s.row}>
        <Text style={s.heading}>In deiner Nähe</Text>
        <Pressable onPress={() => void load()} accessibilityRole="button">
          <Text style={{ color: colors.green }}>Aktualisieren</Text>
        </Pressable>
      </View>
      {items
        .filter((c) => c.status !== 'approved')
        .map((c) => (
          <Pressable
            key={c.id}
            style={s.card}
            onPress={() => router.push(`/cleanup/${c.id}`)}
            accessibilityRole="button"
          >
            <View style={s.row}>
              <Badge status={c.status} />
              <Text style={{ color: colors.muted, fontSize: 13 }}>
                {c.participantCount} dabei
              </Text>
            </View>
            <Text style={s.heading}>{c.title}</Text>
            <Text style={s.subtitle} numberOfLines={2}>
              {c.description}
            </Text>
          </Pressable>
        ))}
      <Button
        title="Müllstelle melden"
        onPress={() => router.push(viewer ? '/report' : '/login')}
      />
    </Page>
  );
}
