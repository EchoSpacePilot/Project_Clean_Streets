import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, Text } from 'react-native';
import type { Cleanup, CleanupDetail } from '@clean-streets/contracts';
import { Badge, Button, Page, s } from '../../components/ui';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
export default function Activity() {
  const { viewer, session, actor } = useSession();
  const [items, setItems] = useState<CleanupDetail[]>([]);
  const [error, setError] = useState('');
  useFocusEffect(
    useCallback(() => {
      if (!viewer) {
        setItems([]);
        return;
      }
      void (async () => {
        try {
          const list = await api<Cleanup[]>('cleanups', session, actor);
          const details = await Promise.all(
            list.map((c) =>
              api<CleanupDetail>(`cleanups/${c.id}`, session, actor),
            ),
          );
          setItems(details.filter((c) => c.joined || c.isReporter));
          setError('');
        } catch (e) {
          setError(
            e instanceof Error ? e.message : 'Aktivitäten nicht verfügbar.',
          );
        }
      })();
    }, [viewer, session, actor]),
  );
  return (
    <Page>
      <Text style={s.title}>Gemeinsam dranbleiben.</Text>
      <Text style={s.subtitle}>
        Deine Meldungen, Teilnahmen und Rückfragen an einem Ort.
      </Text>
      {!!error && <Text style={s.error}>{error}</Text>}
      {!viewer ? (
        <Button
          title="Anmelden und mitmachen"
          onPress={() => router.push('/login')}
        />
      ) : items.length === 0 ? (
        <>
          <Text style={s.subtitle}>
            Deine erste Sammlung wartet schon auf dich.
          </Text>
          <Button
            title="Sammelstellen entdecken"
            onPress={() => router.push('/')}
          />
        </>
      ) : (
        items.map((c) => (
          <Pressable
            accessibilityRole="button"
            key={c.id}
            onPress={() => router.push(`/cleanup/${c.id}`)}
            style={s.card}
          >
            <Badge status={c.status} />
            <Text style={s.heading}>{c.title}</Text>
            <Text style={s.subtitle}>
              {c.isReporter ? 'Von dir gemeldet' : 'Du sammelst mit'}
              {c.canRespond ? ' · Deine Antwort wird gebraucht' : ''}
            </Text>
          </Pressable>
        ))
      )}
    </Page>
  );
}
