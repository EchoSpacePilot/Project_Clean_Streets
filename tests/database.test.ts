import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const db = new PGlite();
const ids = {
  reporter: '00000000-0000-4000-8000-000000000001',
  helper: '00000000-0000-4000-8000-000000000002',
  third: '00000000-0000-4000-8000-000000000004',
  reviewer: '00000000-0000-4000-8000-000000000003',
  reviewer2: '00000000-0000-4000-8000-000000000005',
};
async function asUser<T>(
  user: string | null,
  sql: string,
  args: unknown[] = [],
) {
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [
    user ?? '',
  ]);
  try {
    return await db.query<T>(sql, args);
  } finally {
    await db.exec('reset role');
  }
}
beforeAll(async () => {
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon,authenticated,service_role;
    grant execute on function auth.uid() to anon,authenticated,service_role;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated,service_role;
    grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
  `);
  for (const file of readdirSync('supabase/migrations').sort())
    await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
  for (const id of Object.values(ids))
    await db.query('insert into auth.users(id) values($1)', [id]);
  for (const id of [ids.reporter, ids.helper, ids.reviewer, ids.reviewer2])
    await db.query('insert into private.reviewers(user_id) values($1)', [id]);
});
afterAll(async () => {
  await db.close();
});
describe('Postgres permissions and state transitions', () => {
  let cleanup: string;
  const beforePath = `${ids.reporter}/before.jpg`;
  const afterPath = `${ids.helper}/after.jpg`;
  it('creates a report only after the owner uploaded private evidence', async () => {
    await expect(
      asUser(ids.reporter, 'select public.create_cleanup($1,$2,$3,$4,$5)', [
        'Am Campus',
        'Verpackungen neben dem Weg',
        50.7,
        6.1,
        beforePath,
      ]),
    ).rejects.toThrow();
    await asUser(
      ids.reporter,
      "insert into storage.objects(bucket_id,name) values('evidence',$1)",
      [beforePath],
    );
    const result = await asUser<{ id: string }>(
      ids.reporter,
      'select public.create_cleanup($1,$2,$3,$4,$5) as id',
      ['Am Campus', 'Verpackungen neben dem Weg', 50.7, 6.1, beforePath],
    );
    cleanup = result.rows[0].id;
    expect(
      (
        await asUser<{ count: number }>(
          null,
          'select count(*)::integer as count from public.cleanup_map',
        )
      ).rows[0].count,
    ).toBe(1);
    expect(
      (await asUser(null, 'select * from storage.objects')).rows,
    ).toHaveLength(0);
    await expect(
      asUser(null, 'select * from public.cleanups'),
    ).rejects.toThrow();
    await expect(
      asUser(
        ids.helper,
        "insert into storage.objects(bucket_id,name) values('evidence',$1)",
        [`${ids.reporter}/forged.jpg`],
      ),
    ).rejects.toThrow();
  });
  it('excludes the reporter from safety review even with reviewer privileges', async () => {
    await expect(
      asUser(ids.reporter, 'select public.review_cleanup($1,$2,$3)', [
        cleanup,
        'release_report',
        'Eigene Meldung geprüft',
      ]),
    ).rejects.toThrow(/Independent reviewer/);
    await asUser(ids.reviewer, 'select public.review_cleanup($1,$2,$3)', [
      cleanup,
      'release_report',
      'Nur lose Verpackungen, zur Sammlung freigegeben',
    ]);
    await expect(
      asUser(
        ids.reporter,
        "update public.cleanups set status='approved', approved_at=now() where id=$1",
        [cleanup],
      ),
    ).rejects.toThrow();
  });
  it('keeps three helpers unique across repeated joins and blocks self-review', async () => {
    for (const id of [ids.reporter, ids.helper, ids.third]) {
      await asUser(id, 'select public.join_cleanup($1)', [cleanup]);
      await asUser(id, 'select public.join_cleanup($1)', [cleanup]);
    }
    expect(
      (
        await db.query<{ count: number }>(
          'select count(*)::integer as count from public.participations',
        )
      ).rows[0].count,
    ).toBe(3);
    await expect(
      asUser(ids.helper, 'select public.review_cleanup($1,$2,$3)', [
        cleanup,
        'approve',
        'Eigene Sammlung bestätigen',
      ]),
    ).rejects.toThrow(/Independent reviewer/);
    await expect(
      asUser(ids.helper, 'select public.record_screening($1,$2)', [
        cleanup,
        {},
      ]),
    ).rejects.toThrow();
  });
  it('survives missing uploads, supports a follow-up, and counts approval once', async () => {
    await expect(
      asUser(ids.helper, 'select public.submit_cleanup($1,$2,$3)', [
        cleanup,
        afterPath,
        'Im geeigneten Behälter entsorgt',
      ]),
    ).rejects.toThrow(/Upload/);
    expect(
      (
        await db.query<{ status: string }>(
          'select status from public.cleanups where id=$1',
          [cleanup],
        )
      ).rows[0].status,
    ).toBe('in_progress');
    await asUser(
      ids.helper,
      "insert into storage.objects(bucket_id,name) values('evidence',$1)",
      [afterPath],
    );
    await asUser(ids.helper, 'select public.submit_cleanup($1,$2,$3)', [
      cleanup,
      afterPath,
      'Im geeigneten Behälter entsorgt',
    ]);
    await asUser(ids.helper, 'select public.submit_cleanup($1,$2,$3)', [
      cleanup,
      afterPath,
      'Im geeigneten Behälter entsorgt',
    ]);
    const analysis = {
      schemaVersion: '1',
      task: 'cleanup_review',
      outcome: 'likely_cleaner',
      source: 'model',
      confidence: 0.96,
      modelVersion: 'test-revision',
      explanation: 'Synthetischer Modellhinweis',
    };
    await expect(
      asUser(ids.helper, 'select public.record_submission_analysis($1,$2,$3)', [
        cleanup,
        afterPath,
        analysis,
      ]),
    ).rejects.toThrow();
    await db.exec('set role service_role');
    try {
      await db.query('select public.record_submission_analysis($1,$2,$3)', [
        cleanup,
        afterPath,
        analysis,
      ]);
    } finally {
      await db.exec('reset role');
    }
    expect(
      (
        await db.query<{ status: string }>(
          'select status from public.cleanups where id=$1',
          [cleanup],
        )
      ).rows[0].status,
    ).toBe('pending_review');
    await asUser(ids.reviewer, 'select public.review_cleanup($1,$2,$3)', [
      cleanup,
      'needs_info',
      'Bitte den Behälter genauer beschreiben',
    ]);
    await expect(
      asUser(ids.reporter, 'select public.submit_cleanup($1,$2,$3)', [
        cleanup,
        beforePath,
        'Antwort einer anderen Person',
      ]),
    ).rejects.toThrow(/Only the submitter/);
    const revisedPath = `${ids.helper}/after-revised.jpg`;
    await asUser(
      ids.helper,
      "insert into storage.objects(bucket_id,name) values('evidence',$1)",
      [revisedPath],
    );
    await asUser(ids.helper, 'select public.submit_cleanup($1,$2,$3)', [
      cleanup,
      revisedPath,
      'Verpackungen getrennt im gelben Behälter entsorgt',
    ]);
    await db.query('select public.record_submission_analysis($1,$2,$3)', [
      cleanup,
      afterPath,
      analysis,
    ]);
    expect(
      (
        await db.query<{ analysis: unknown }>(
          'select analysis from public.submissions where cleanup_id=$1',
          [cleanup],
        )
      ).rows[0].analysis,
    ).toBeNull();
    for (const reviewer of [ids.reviewer, ids.reviewer2])
      await asUser(reviewer, 'select public.review_cleanup($1,$2,$3)', [
        cleanup,
        'approve',
        'Nachweise geprüft, Sammlung bestätigt',
      ]);
    expect(
      (
        await asUser<{ approved_cleanups: number }>(
          null,
          'select * from public.community_stats',
        )
      ).rows[0].approved_cleanups,
    ).toBe(1);
    expect(
      (
        await db.query<{ count: number }>(
          'select count(*)::integer as count from public.submissions',
        )
      ).rows[0].count,
    ).toBe(1);
    expect(
      (
        await db.query<{ count: number }>(
          "select count(*)::integer as count from public.review_events where decision='approve'",
        )
      ).rows[0].count,
    ).toBe(1);
    expect(
      (
        await db.query<{ count: number }>(
          'select count(*)::integer as count from public.participations',
        )
      ).rows[0].count,
    ).toBe(3);
  });
});
