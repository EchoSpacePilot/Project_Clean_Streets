import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import type { CleanupDetail } from '@clean-streets/contracts';
import { Button, Field, Page, PhotoPicker, s } from '../../components/ui';
import { api, uploadPhoto } from '../../lib/api';
import { useSession } from '../../lib/session';

export default function Submit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { viewer, session, actor } = useSession();
  const [cleanup, setCleanup] = useState<CleanupDetail | null>(null);
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void api<CleanupDetail>(`cleanups/${id}`, session, actor)
      .then((c) => {
        setCleanup(c);
        setNote(c.disposalNote ?? '');
      })
      .catch((e) => setError(e.message));
  }, [id, session, actor]);
  async function submit() {
    if (!photo) return;
    setBusy(true);
    setError('');
    try {
      let uploaded = path;
      if (!uploaded) {
        uploaded = await uploadPhoto(photo, session, actor);
        setPath(uploaded);
      }
      await api(`cleanups/${id}/submit`, session, actor, {
        photoPath: uploaded,
        disposalNote: note,
      });
      router.replace(`/cleanup/${id}`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Nachweis nicht gespeichert. Bitte erneut versuchen.',
      );
    } finally {
      setBusy(false);
    }
  }
  const allowed =
    !!viewer &&
    !!cleanup?.joined &&
    (cleanup.status === 'in_progress' || cleanup.canRespond);
  return (
    <Page>
      <Text style={s.title}>Zeig, was ihr geschafft habt.</Text>
      <Text style={s.subtitle}>
        Nachher-Foto und Entsorgungsnotiz werden gemeinsam zur Prüfung
        eingereicht.
      </Text>
      {cleanup?.reviewReason && (
        <Text style={s.error}>{cleanup.reviewReason}</Text>
      )}
      <PhotoPicker
        value={photo}
        onChange={(value) => {
          setPhoto(value);
          setPath(null);
        }}
      />
      <Field
        label="Wohin kam der gesammelte Müll?"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={1500}
        placeholder="Zum Beispiel: Verpackungen getrennt und in geeignete Behälter gegeben."
      />
      {!!error && <Text style={s.error}>{error}</Text>}
      <Button
        title={
          cleanup?.canRespond
            ? 'Antwort und Nachweis senden'
            : 'Zur Prüfung einreichen'
        }
        disabled={!allowed || !photo || note.trim().length < 10}
        busy={busy}
        onPress={() => void submit()}
      />
      <Text style={s.subtitle}>
        Wenn der Upload fehlschlägt, bleiben Fotoauswahl und Text für einen
        erneuten Versuch erhalten. Dein Beitrag zählt nach unabhängiger
        Bestätigung.
      </Text>
    </Page>
  );
}
