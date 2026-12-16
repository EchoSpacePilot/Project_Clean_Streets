import {
  MAX_IMAGE_BYTES,
  profileInput,
  reportInput,
  reviewInput,
  submissionInput,
} from '@clean-streets/contracts';
import { ZodError } from 'zod';
import { AppError } from '../../../../server/demo-store';
import { getRepository } from '../../../../server/repository';
import { screenPhoto } from '../../../../server/model';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path: string[] }> };
function cors(request: Request) {
  const origin = request.headers.get('origin');
  const allowed = (
    process.env.ALLOWED_ORIGINS ??
    'http://localhost:8081,http://127.0.0.1:8081,http://localhost:3000,http://127.0.0.1:3000'
  ).split(',');
  const headers: Record<string, string> = {
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (origin && allowed.includes(origin))
    headers['Access-Control-Allow-Origin'] = origin;
  headers['Access-Control-Allow-Headers'] =
    'Authorization, Content-Type, X-Demo-Actor';
  headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
  return headers;
}
async function handle(request: Request, context: Context) {
  const headers = cors(request);
  try {
    const origin = request.headers.get('origin');
    if (origin && !headers['Access-Control-Allow-Origin'])
      throw new AppError(403, 'Origin not allowed.');
    const path = (await context.params).path;
    if (request.method === 'GET' && path[0] === 'health')
      return Response.json(
        {
          service: 'clean-streets-api',
          mode: process.env.APP_MODE ?? 'supabase',
        },
        { headers },
      );
    const repo = await getRepository(request);
    let data: unknown;
    if (request.method === 'GET') {
      if (path[0] === 'me') data = repo.viewer;
      else if (path[0] === 'progress') data = await repo.progress();
      else if (path[0] === 'cleanups' && !path[1]) data = await repo.list();
      else if (path[0] === 'cleanups' && path.length === 2)
        data = await repo.detail(path[1]);
      else if (path[0] === 'evidence') {
        const photo = await repo.readPhoto(
          new URL(request.url).searchParams.get('path') ?? '',
        );
        return new Response(new Uint8Array(photo.bytes), {
          headers: {
            ...headers,
            'Content-Type': photo.type,
            'X-Content-Type-Options': 'nosniff',
          },
        });
      } else throw new AppError(404, 'Route not found.');
    } else {
      if (!repo.viewer) throw new AppError(401, 'Bitte zuerst anmelden.');
      if (path[0] === 'uploads') {
        const length = Number(request.headers.get('content-length'));
        if (length > MAX_IMAGE_BYTES + 65536)
          throw new AppError(413, 'Das Foto ist größer als 8 MiB.');
        const form = await request.formData();
        const image = form.get('image');
        if (
          !(image instanceof File) ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(image.type)
        )
          throw new AppError(
            415,
            'Bitte ein JPEG-, PNG- oder WebP-Foto auswählen.',
          );
        if (image.size > MAX_IMAGE_BYTES || image.size === 0)
          throw new AppError(413, 'Bitte ein Foto bis 8 MiB auswählen.');
        const bytes = new Uint8Array(await image.arrayBuffer());
        const signatureMatches =
          image.type === 'image/jpeg'
            ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
            : image.type === 'image/png'
              ? Buffer.from(bytes.subarray(0, 8)).equals(
                  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
                )
              : Buffer.from(bytes.subarray(0, 4)).toString() === 'RIFF' &&
                Buffer.from(bytes.subarray(8, 12)).toString() === 'WEBP';
        if (!signatureMatches)
          throw new AppError(415, 'Die Datei ist kein unterstütztes Bild.');
        data = { path: await repo.upload(bytes, image.type) };
      } else if (path[0] === 'profile') {
        await repo.saveProfile(profileInput.parse(await request.json()));
        data = { saved: true };
      } else if (path[0] === 'cleanups' && !path[1]) {
        const input = reportInput.parse(await request.json());
        const id = await repo.create(input);
        const photo = await repo.readPhoto(input.photoPath);
        const analysis = await screenPhoto(photo.bytes, photo.type);
        await repo.recordScreening(id, analysis);
        data = { id, analysis };
      } else if (path[0] === 'cleanups' && path.length === 3) {
        if (path[2] === 'join') await repo.join(path[1]);
        else if (path[2] === 'submit')
          await repo.submit(
            path[1],
            submissionInput.parse(await request.json()),
          );
        else if (path[2] === 'review')
          await repo.review(path[1], reviewInput.parse(await request.json()));
        else throw new AppError(404, 'Route not found.');
        data = { saved: true };
      } else throw new AppError(404, 'Route not found.');
    }
    return Response.json({ data }, { headers });
  } catch (error) {
    const status =
      error instanceof AppError
        ? error.status
        : error instanceof ZodError || error instanceof SyntaxError
          ? 400
          : 500;
    const message =
      error instanceof AppError
        ? error.message
        : error instanceof ZodError
          ? error.issues
              .map((i) => `${i.path.join('.')}: ${i.message}`)
              .join('; ')
          : 'Die Anfrage konnte nicht gespeichert werden. Bitte erneut versuchen.';
    if (status === 500)
      console.error(
        'API request failed',
        error instanceof Error ? error.name : 'unknown',
      );
    return Response.json({ error: message }, { status, headers });
  }
}
export const GET = handle;
export const POST = handle;
export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: cors(request) });
}
