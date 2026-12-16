import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Linking, Share, Switch, Text, View } from 'react-native';
import type { Progress } from '@clean-streets/contracts';
import { type } from '../../components/identity';
import { Button, Page, colors, s } from '../../components/ui';
import { api, apiUrl, demoMode } from '../../lib/api';
import { supabase, useSession } from '../../lib/session';

export default function Profile() {
  const { viewer, session, actor, setActor, refreshViewer } = useSession();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState('');
  useFocusEffect(
    useCallback(() => {
      void api<Progress>('progress', session, actor)
        .then(setProgress)
        .catch((e) => setError(e.message));
    }, [session, actor]),
  );
  async function optIn(value: boolean) {
    if (!viewer) return;
    try {
      await api('profile', session, actor, {
        displayName: viewer.displayName,
        leaderboardOptIn: value,
      });
      await refreshViewer();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
    }
  }
  return (
    <Page>
      <Text style={s.title}>Dein Impact</Text>
      {!!error && <Text style={s.error}>{error}</Text>}
      <View style={[s.card, { backgroundColor: colors.ink }]}>
        <Text
          style={{
            color: colors.lime,
            fontSize: 13,
            fontFamily: type.bold,
            letterSpacing: 0.8,
          }}
        >
          DEIN RANG
        </Text>
        <Text
          style={{
            color: 'white',
            fontSize: 26,
            fontFamily: type.display,
            letterSpacing: -1,
          }}
        >
          {progress?.rank ?? 'Newcomer'}
        </Text>
        <Text style={{ color: colors.mint, fontSize: 16 }}>
          {progress?.approvedParticipations ?? 0} bestätigte Teilnahmen
        </Text>
        <View
          style={{ height: 7, borderRadius: 7, backgroundColor: '#33644E' }}
        >
          <View
            style={{
              height: 7,
              borderRadius: 7,
              backgroundColor: colors.lime,
              width: `${Math.min(100, (progress?.approvedParticipations ?? 0) * 10)}%`,
            }}
          />
        </View>
        <Text style={{ color: colors.mint, fontSize: 14 }}>
          {progress?.nextRank
            ? `Noch ${progress.remaining} bis ${progress.nextRank}`
            : 'Du machst Aachen ein Stück sauberer.'}
        </Text>
      </View>
      {viewer ? (
        <>
          <Text style={s.heading}>{viewer.displayName}</Text>
          <Button
            title="Meinen Impact teilen"
            secondary
            onPress={() =>
              void Share.share({
                message: `Ich habe bei ${progress?.approvedParticipations ?? 0} bestätigten Cleanups mitgeholfen. Mein Rang: ${progress?.rank ?? 'Newcomer'}. Gemeinsam für saubere Straßen in Aachen!`,
              })
            }
          />
          <View style={s.card}>
            <View style={s.row}>
              <Text style={[s.label, { flex: 1 }]}>
                Mit Anzeigename in der Rangliste erscheinen
              </Text>
              <Switch
                accessibilityLabel="Teilnahme an der Rangliste"
                value={viewer.leaderboardOptIn}
                onValueChange={(value) => void optIn(value)}
                trackColor={{ true: colors.ink }}
              />
            </View>
            <Text style={s.subtitle}>
              Nur bestätigte Teilnahmen zählen. Meldungen und Fotos allein geben
              keine Punkte.
            </Text>
          </View>
        </>
      ) : (
        <Button title="Anmelden" onPress={() => router.push('/login')} />
      )}
      <Text style={s.heading}>Community-Rangliste</Text>
      <Text style={s.subtitle}>
        In Aachen gereinigte Orte · {progress?.communityCleanups ?? 0}
      </Text>
      {progress?.leaders.length ? (
        progress.leaders.map((leader, i) => (
          <View style={s.row} key={`${leader.displayName}-${i}`}>
            <Text style={s.label}>
              {i + 1}. {leader.displayName}
            </Text>
            <Text style={{ color: colors.ink }}>
              {leader.approvedParticipations} Teilnahmen
            </Text>
          </View>
        ))
      ) : (
        <Text style={s.subtitle}>
          Hier erscheinen freiwillig geteilte, bestätigte Beiträge.
        </Text>
      )}
      {demoMode && (
        <View style={s.card}>
          <Text style={s.heading}>Vorschau-Konto wechseln</Text>
          <Text style={s.subtitle}>
            Nur lokale Testidentitäten. Keine echte Anmeldung.
          </Text>
          {[
            ['guest', 'Gast'],
            ['yassir', 'Yassir'],
            ['yannick', 'Jannik'],
          ].map(([value, name]) => (
            <Button
              key={value}
              title={`${actor === value ? '✓ ' : ''}${name}`}
              secondary
              onPress={() => setActor(value)}
            />
          ))}
          <Button
            title="Reviewer am Desktop öffnen"
            secondary
            onPress={() => void Linking.openURL(apiUrl)}
          />
        </View>
      )}
      {!demoMode && viewer && (
        <Button
          title="Abmelden"
          secondary
          onPress={() => void supabase?.auth.signOut()}
        />
      )}
    </Page>
  );
}
