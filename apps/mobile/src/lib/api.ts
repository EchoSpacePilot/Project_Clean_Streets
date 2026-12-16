import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import type { Session } from '@supabase/supabase-js';

const configured = process.env.EXPO_PUBLIC_API_URL;
const host =
  Platform.OS === 'web'
    ? globalThis.location?.hostname
    : Constants.expoConfig?.hostUri?.split(':')[0];
export const apiUrl =
  configured && configured !== 'auto'
    ? configured
    : `http://${host || 'localhost'}:3000`;
export const demoMode = process.env.EXPO_PUBLIC_APP_MODE === 'demo';
type Envelope<T> = { data: T; error?: string };
export async function api<T>(
  path: string,
  session: Session | null,
  actor: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (demoMode) headers['X-Demo-Actor'] = actor;
  else if (session?.access_token)
    headers.Authorization = `Bearer ${session.access_token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${apiUrl}/api/v1/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = (await response.json()) as Envelope<T>;
  if (!response.ok)
    throw new Error(result.error ?? 'Die Verbindung ist fehlgeschlagen.');
  return result.data;
}
export async function uploadPhoto(
  asset: ImagePickerAsset,
  session: Session | null,
  actor: string,
): Promise<string> {
  const form = new FormData();
  const type = asset.mimeType ?? 'image/jpeg';
  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob();
    form.append('image', blob, asset.fileName ?? 'photo.jpg');
  } else {
    // React Native FormData accepts a URI-based file descriptor.
    form.append('image', {
      uri: asset.uri,
      type,
      name: asset.fileName ?? 'photo.jpg',
    } as unknown as Blob);
  }
  const headers: Record<string, string> = demoMode
    ? { 'X-Demo-Actor': actor }
    : { Authorization: `Bearer ${session?.access_token ?? ''}` };
  const response = await fetch(`${apiUrl}/api/v1/uploads`, {
    method: 'POST',
    headers,
    body: form,
  });
  const result = (await response.json()) as Envelope<{ path: string }>;
  if (!response.ok)
    throw new Error(
      result.error ?? 'Upload fehlgeschlagen. Bitte erneut versuchen.',
    );
  return result.data.path;
}
export function evidenceSource(
  url: string | null,
  session: Session | null,
  actor: string,
) {
  if (!url) return undefined;
  const headers: Record<string, string> = demoMode
    ? { 'X-Demo-Actor': actor }
    : { Authorization: `Bearer ${session?.access_token ?? ''}` };
  return { uri: url.startsWith('/') ? `${apiUrl}${url}` : url, headers };
}
