import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { Button, Field, Page, s } from '../components/ui';
import { api, demoMode } from '../lib/api';
import { supabase, useSession } from '../lib/session';

export default function Login() {
  const { setActor } = useSession();
  const { next } = useLocalSearchParams<{ next?: string }>();
  function continueAfterLogin() {
    if (next === 'report') router.replace('/report');
    else router.back();
  }
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [signup, setSignup] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function authenticate() {
    if (!supabase) {
      setMessage(
        'Supabase ist noch nicht eingerichtet. Siehe die lokale Entwicklungsanleitung.',
      );
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const result = signup
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (!result.data.session) {
        setMessage(
          'Bitte bestätige zuerst deine E-Mail und melde dich danach an.',
        );
        return;
      }
      if (signup)
        await api('profile', result.data.session, 'guest', {
          displayName: name || 'Clean Helper',
          leaderboardOptIn: false,
        });
      continueAfterLogin();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Anmeldung fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page>
      <Text style={s.title}>Ein Konto.{'\n'}Viele kleine Veränderungen.</Text>
      <Text style={s.subtitle}>
        Die Karte ist für alle sichtbar. Zum Melden und Mithelfen brauchst du
        ein Konto.
      </Text>
      {demoMode ? (
        <>
          <Text style={s.error}>
            Lokale Vorschau: Diese Testkonten sind keine echten Benutzerkonten.
          </Text>
          <Button
            title="Als Yassir ausprobieren"
            onPress={() => {
              setActor('yassir');
              continueAfterLogin();
            }}
          />
          <Button
            title="Als Jannik ausprobieren"
            secondary
            onPress={() => {
              setActor('yannick');
              continueAfterLogin();
            }}
          />
        </>
      ) : (
        <>
          {signup && (
            <Field
              label="Anzeigename"
              value={name}
              onChangeText={setName}
              maxLength={40}
            />
          )}
          <Field
            label="E-Mail"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Field
            label="Passwort"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={signup ? 'new-password' : 'current-password'}
          />
          {!!message && <Text style={s.error}>{message}</Text>}
          <Button
            title={signup ? 'Konto erstellen' : 'Anmelden'}
            busy={busy}
            disabled={!email || password.length < 8}
            onPress={() => void authenticate()}
          />
          <Button
            title={
              signup ? 'Ich habe schon ein Konto' : 'Neues Konto erstellen'
            }
            secondary
            onPress={() => setSignup(!signup)}
          />
        </>
      )}
    </Page>
  );
}
