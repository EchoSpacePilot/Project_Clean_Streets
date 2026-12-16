import { useEffect, useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { evidenceSource } from '../lib/api';
import { useSession } from '../lib/session';
import { s } from './ui';
export default function EvidencePhoto({
  url,
  label,
}: {
  url: string | null;
  label: string;
}) {
  const { session, actor } = useSession();
  const [blob, setBlob] = useState<string | null>(null);
  useEffect(() => {
    if (!url || Platform.OS !== 'web') return;
    const source = evidenceSource(url, session, actor)!;
    let objectUrl: string | undefined;
    let active = true;
    setBlob(null);
    void fetch(source.uri, { headers: source.headers })
      .then((response) => {
        if (!response.ok) throw new Error('Photo unavailable');
        return response.blob();
      })
      .then((data) => {
        objectUrl = URL.createObjectURL(data);
        if (active) setBlob(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, session, actor]);
  if (!url) return null;
  const source =
    Platform.OS === 'web'
      ? blob
        ? { uri: blob }
        : undefined
      : evidenceSource(url, session, actor);
  return (
    <View style={{ gap: 7 }}>
      <Text style={s.label}>{label}</Text>
      {source ? (
        <Image
          source={source}
          style={{ height: 210, borderRadius: 16 }}
          accessibilityLabel={label}
        />
      ) : (
        <Text style={s.subtitle}>Foto wird geladen …</Text>
      )}
    </View>
  );
}
