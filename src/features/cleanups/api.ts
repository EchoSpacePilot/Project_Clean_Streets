import { backend } from '../../lib/supabase/client'
import type { CleanupPin, CleanupStatus } from '../../lib/supabase/models'

const bucket = 'cleanup-evidence'
export const photoMimeTypes = 'image/jpeg,image/png,image/webp'

export async function uploadEvidence(user: string, kind: 'before' | 'after', id: string, file: File) {
  if (file.size > 10 * 1024 * 1024 || !photoMimeTypes.split(',').includes(file.type)) {
    throw new Error('Wähle ein JPEG-, PNG- oder WebP-Foto mit höchstens 10 MB.')
  }
  const { error } = await backend().storage.from(bucket).upload(`${user}/${kind}/${id}`, file)
  if (error && error.status !== 409 && !['409', 'Duplicate', 'ResourceAlreadyExists'].includes(error.statusCode ?? '')) {
    throw error
  }
}

export async function evidenceUrl(path: string, storageBucket = bucket) {
  const { data, error } = await backend().storage.from(storageBucket).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

export async function listPins() {
  const pins: CleanupPin[] = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await backend().from('cleanup_map').select()
      .order('id').range(offset, offset + pageSize - 1)
    if (error) throw error
    pins.push(...data)
    if (data.length < pageSize) return pins
  }
}

export const statusLabel = {
  open: 'Offen',
  pending_review: 'In Prüfung',
  changes_requested: 'Rückfrage offen',
  approved: 'Abgeschlossen',
  rejected: 'Abgelehnt',
} as const satisfies Record<CleanupStatus, string>

export const cityLink = 'https://serviceportal.aachen.de/suche/-/vr-bis-detail/dienstleistung/5802006/show'
