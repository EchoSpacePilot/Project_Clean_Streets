import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import * as Location from 'expo-location';
import type { ImagePickerAsset } from 'expo-image-picker';
import { distanceMeters, type Cleanup } from '@clean-streets/contracts';
import CleanupMap from '../components/CleanupMap';
import { Button, Field, Page, PhotoPicker, s } from '../components/ui';
import { api, uploadPhoto } from '../lib/api';
import { useSession } from '../lib/session';

export default function Report() {
  const { viewer, session, actor } = useSession();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pin, setPin] = useState({ latitude: 50.7565, longitude: 6.0964 });
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [nearby, setNearby] = useState<Cleanup[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState(
    'Tippe auf die Karte oder korrigiere die Koordinaten.',
  );
  useEffect(() => {
    void api<Cleanup[]>('cleanups', session, actor)
      .then(setNearby)
      .catch(() =>
        setError(
          'Nahe Meldungen konnten nicht geladen werden. Bitte vor dem Melden erneut versuchen.',
        ),
      );
  }, [session, actor]);
  const duplicates = nearby.filter(
    (c) =>
      ['open', 'in_progress'].includes(c.status) &&
      distanceMeters(pin, c) < 300,
  );
  async function locate() {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationMessage(
          'Standortzugriff abgelehnt. Du kannst den Pin weiterhin manuell setzen.',
        );
        return;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setPin({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      setLocationMessage(
        'Standort übernommen. Bitte den Pin prüfen und bei Bedarf korrigieren.',
      );
    } catch {
      setLocationMessage(
        'Standort nicht verfügbar. Bitte den Pin manuell setzen.',
      );
    }
  }
  async function submit() {
    if (!photo || !viewer) return;
    setBusy(true);
    setError('');
    try {
      let path = uploadedPath;
      if (!path) {
        path = await uploadPhoto(photo, session, actor);
        setUploadedPath(path);
      }
      const result = await api<{ id: string }>('cleanups', session, actor, {
        title,
        description,
        ...pin,
        photoPath: path,
      });
      router.replace(`/cleanup/${result.id}`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Meldung nicht gespeichert. Dein Entwurf bleibt erhalten.',
      );
    } finally {
      setBusy(false);
    }
  }
  if (!viewer)
    return (
      <Page>
        <Text style={s.title}>Gemeinsam starten.</Text>
        <Button title="Zuerst anmelden" onPress={() => router.push('/login')} />
      </Page>
    );
  return (
    <Page>
      <Text style={s.title}>Hier können wir etwas verändern.</Text>
      <Text style={s.subtitle}>
        Prüfe zuerst die vorhandenen Stellen. Vielleicht sammelt schon jemand
        mit.
      </Text>
      <CleanupMap
        cleanups={duplicates}
        pin={pin}
        onPin={(latitude, longitude) => setPin({ latitude, longitude })}
        onSelect={(id) => router.push(`/cleanup/${id}`)}
      />
      <Button
        title="Meinen Standort verwenden"
        secondary
        onPress={() => void locate()}
      />
      <Text style={s.subtitle}>{locationMessage}</Text>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Field
            label="Breitengrad"
            value={String(pin.latitude)}
            keyboardType="numbers-and-punctuation"
            onChangeText={(value) => {
              const n = Number(value.replace(',', '.'));
              if (Number.isFinite(n)) setPin((p) => ({ ...p, latitude: n }));
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Längengrad"
            value={String(pin.longitude)}
            keyboardType="numbers-and-punctuation"
            onChangeText={(value) => {
              const n = Number(value.replace(',', '.'));
              if (Number.isFinite(n)) setPin((p) => ({ ...p, longitude: n }));
            }}
          />
        </View>
      </View>
      {duplicates.length > 0 && (
        <View style={s.card}>
          <Text style={s.heading}>Schon in der Nähe gemeldet</Text>
          {duplicates.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => router.push(`/cleanup/${c.id}`)}
            >
              <Text style={s.subtitle}>
                ◎ {c.title} · ansehen und mithelfen
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <Field
        label="Kurzer Titel"
        value={title}
        onChangeText={setTitle}
        maxLength={100}
        placeholder="Zum Beispiel: Becher am Campus"
      />
      <Field
        label="Was hast du entdeckt?"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={1500}
        placeholder="Beschreibe die Stelle, ohne persönliche Daten zu nennen."
      />
      <PhotoPicker
        value={photo}
        onChange={(value) => {
          setPhoto(value);
          setUploadedPath(null);
        }}
      />
      <Text style={s.subtitle}>
        Die KI prüft das Foto auf mögliche Gefahren. Bei Unsicherheit bleibt die
        Stelle zunächst zur menschlichen Prüfung vorgemerkt. Eine Meldung allein
        erhöht deinen Rang nicht.
      </Text>
      {!!error && <Text style={s.error}>{error}</Text>}
      <Button
        title="Meldung einreichen"
        busy={busy}
        disabled={
          !photo || title.trim().length < 5 || description.trim().length < 10
        }
        onPress={() => void submit()}
      />
    </Page>
  );
}
