import { useCallback, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Linking, Text, View } from 'react-native';
import {
  CITY_REPORT_URL,
  isJoinable,
  type CleanupDetail,
} from '@clean-streets/contracts';
import { Badge, Button, Page, s } from '../../components/ui';
import EvidencePhoto from '../../components/EvidencePhoto';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { viewer, session, actor } = useSession();
  const [cleanup, setCleanup] = useState<CleanupDetail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      setCleanup(await api<CleanupDetail>(`cleanups/${id}`, session, actor));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nicht verfügbar.');
    }
  }, [id, session, actor]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  async function join() {
    if (!viewer) {
      router.push('/login');
      return;
    }
    setBusy(true);
    try {
      await api(`cleanups/${id}/join`, session, actor, {});
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Teilnahme fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page>
      {!!error && <Text style={s.error}>{error}</Text>}
      {cleanup ? (
        <>
          <Badge status={cleanup.status} />
          <Text style={s.title}>{cleanup.title}</Text>
          <Text style={s.subtitle}>{cleanup.description}</Text>
          <View style={s.card}>
            <Text style={s.heading}>
              {cleanup.participantCount} Menschen sammeln mit
            </Text>
            <Text style={s.subtitle}>
              {cleanup.latitude.toFixed(5)}, {cleanup.longitude.toFixed(5)}
            </Text>
            {cleanup.isReporter && (
              <Text style={s.subtitle}>
                Du hast diese Stelle gemeldet und kannst selbst mithelfen.
              </Text>
            )}
          </View>
          {cleanup.status === 'hazard_review' && (
            <View style={s.card}>
              <Text style={s.heading}>
                {cleanup.analysis?.outcome === 'potential_hazard'
                  ? '⚠ Möglicherweise gefährlicher Abfall'
                  : 'Diese Stelle braucht eine Prüfung'}
              </Text>
              <Text style={s.subtitle}>
                Bitte vorerst nichts berühren oder einsammeln. Ein Bildmodell
                kann die Sicherheit nicht garantieren. Eine prüfende Person
                entscheidet über die Freigabe.
              </Text>
              {cleanup.analysis?.source === 'unconfigured' && (
                <Text style={s.subtitle}>
                  Die automatische Bildprüfung ist noch nicht verfügbar.
                </Text>
              )}
            </View>
          )}
          <EvidencePhoto
            url={cleanup.beforePhotoUrl}
            label="Vorher-Foto · privat"
          />
          <EvidencePhoto
            url={cleanup.afterPhotoUrl}
            label="Nachher-Foto · privat"
          />
          {cleanup.disposalNote && (
            <View style={s.card}>
              <Text style={s.heading}>So wurde entsorgt</Text>
              <Text style={s.subtitle}>{cleanup.disposalNote}</Text>
            </View>
          )}
          {cleanup.reviewReason && (
            <View style={s.card}>
              <Text style={s.heading}>Rückmeldung der Prüfung</Text>
              <Text style={s.subtitle}>{cleanup.reviewReason}</Text>
            </View>
          )}
          {isJoinable(cleanup.status) && !cleanup.joined && (
            <Button
              title="Ich sammle mit"
              busy={busy}
              onPress={() => void join()}
            />
          )}
          {cleanup.joined && cleanup.status === 'in_progress' && (
            <Button
              title="Nachher-Foto einreichen"
              onPress={() => router.push(`/submit/${id}`)}
            />
          )}
          {cleanup.canRespond && (
            <Button
              title="Rückfrage beantworten"
              onPress={() => router.push(`/submit/${id}`)}
            />
          )}
          {cleanup.status === 'pending_review' && (
            <Text style={s.subtitle}>
              Der vollständige Nachweis wartet auf unabhängige Prüfung. Dein
              Beitrag zählt nach der Bestätigung.
            </Text>
          )}
          {cleanup.status === 'approved' && (
            <View style={s.card}>
              <Text style={s.heading}>✦ Gemeinsam geschafft!</Text>
              <Text style={s.subtitle}>
                Ein sauberer Ort. Jede teilnehmende Person erhält genau einen
                bestätigten Beitrag.
              </Text>
            </View>
          )}
          <Button
            title="Bei der Stadt melden"
            secondary
            onPress={() => void Linking.openURL(CITY_REPORT_URL)}
          />
          <Text style={s.subtitle}>
            Ein voller Behälter kann auch nach dem Sammeln loser Abfälle bei der
            Stadt gemeldet werden.
          </Text>
          <Button
            title="Stand aktualisieren"
            secondary
            onPress={() => void load()}
          />
        </>
      ) : (
        <Text style={s.subtitle}>Sammelstelle wird geladen …</Text>
      )}
    </Page>
  );
}
