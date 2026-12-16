import { analysisSchema, type Analysis } from '@clean-streets/contracts';

export async function screenPhoto(
  bytes: Uint8Array,
  type: string,
  reference?: { bytes: Uint8Array; type: string },
  task: Analysis['task'] = 'screening',
): Promise<Analysis> {
  const unavailable: Analysis = {
    schemaVersion: '1',
    task,
    outcome: 'inconclusive',
    confidence: null,
    modelVersion: null,
    source: 'unconfigured',
    explanation:
      'Bildprüfung nicht verfügbar. Menschliche Prüfung erforderlich.',
  };
  const token = process.env.MODEL_SERVICE_TOKEN;
  if (!token || (task === 'cleanup_review' && !reference)) return unavailable;
  try {
    const form = new FormData();
    form.set('task', task);
    form.set('image', new Blob([new Uint8Array(bytes)], { type }), 'photo');
    if (reference)
      form.set(
        'reference',
        new Blob([new Uint8Array(reference.bytes)], { type: reference.type }),
        'before-photo',
      );
    const response = await fetch(
      `${process.env.MODEL_SERVICE_URL ?? 'http://127.0.0.1:8000'}/v1/analyze`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) return unavailable;
    const parsed = analysisSchema.safeParse(await response.json());
    return parsed.success && parsed.data.task === task
      ? parsed.data
      : unavailable;
  } catch {
    return unavailable;
  }
}
