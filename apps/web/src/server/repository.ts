import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  getRank,
  type Analysis,
  type Cleanup,
  type CleanupDetail,
  type Progress,
  type ReviewInput,
  type Viewer,
} from '@clean-streets/contracts';
import { AppError, demoUsers, getDemoStore } from './demo-store';
import { screenPhoto } from './model';

export interface Repository {
  viewer: Viewer | null;
  list(): Promise<Cleanup[]>;
  detail(id: string): Promise<CleanupDetail>;
  upload(bytes: Uint8Array, type: string): Promise<string>;
  readPhoto(path: string): Promise<{ bytes: Uint8Array; type: string }>;
  create(input: {
    title: string;
    description: string;
    latitude: number;
    longitude: number;
    photoPath: string;
  }): Promise<string>;
  recordScreening(id: string, analysis: Analysis): Promise<void>;
  join(id: string): Promise<void>;
  submit(
    id: string,
    input: { photoPath: string; disposalNote: string },
  ): Promise<void>;
  review(id: string, input: ReviewInput): Promise<void>;
  progress(): Promise<Progress>;
  saveProfile(input: {
    displayName: string;
    leaderboardOptIn: boolean;
  }): Promise<void>;
}
function signedIn(viewer: Viewer | null): Viewer {
  if (!viewer) throw new AppError(401, 'Bitte zuerst anmelden.');
  return viewer;
}
class DemoRepository implements Repository {
  store = getDemoStore();
  constructor(public viewer: Viewer | null) {}
  async list() {
    return this.store.list();
  }
  async detail(id: string) {
    return this.store.detail(id, this.viewer);
  }
  async upload(bytes: Uint8Array, type: string) {
    return this.store.upload(signedIn(this.viewer), bytes, type);
  }
  async readPhoto(path: string) {
    return this.store.evidence(path, signedIn(this.viewer));
  }
  async create(input: Parameters<DemoStoreCreate>[1]) {
    return this.store.create(signedIn(this.viewer), input);
  }
  async recordScreening(id: string, analysis: Analysis) {
    this.store.recordScreening(id, analysis);
  }
  async join(id: string) {
    this.store.join(id, signedIn(this.viewer));
  }
  async submit(id: string, input: { photoPath: string; disposalNote: string }) {
    this.store.submit(id, signedIn(this.viewer), input);
    const entry = this.store.entry(id);
    const after = this.store.evidence(input.photoPath, signedIn(this.viewer));
    const before = entry.beforePath
      ? this.store.evidence(entry.beforePath, signedIn(this.viewer))
      : undefined;
    const analysis = await screenPhoto(
      after.bytes,
      after.type,
      before,
      'cleanup_review',
    );
    if (entry.afterPath === input.photoPath)
      entry.submissionAnalysis = analysis;
  }
  async review(id: string, input: ReviewInput) {
    this.store.review(id, signedIn(this.viewer), input);
  }
  async progress() {
    return this.store.progress(this.viewer);
  }
  async saveProfile(input: { displayName: string; leaderboardOptIn: boolean }) {
    const current = signedIn(this.viewer);
    const user = Object.values(this.store.users).find(
      (u) => u.id === current.id,
    );
    if (user) Object.assign(user, input);
  }
}
type DemoStoreCreate = ReturnType<typeof getDemoStore>['create'];
type MapRow = {
  id: string;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  status: Cleanup['status'];
  created_at: string;
  participant_count: number;
};
function mapCleanup(row: MapRow): Cleanup {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status,
    createdAt: row.created_at,
    participantCount: row.participant_count,
  };
}
function check(error: { message: string; code?: string } | null) {
  if (error)
    throw new AppError(error.code === '42501' ? 403 : 400, error.message);
}
class SupabaseRepository implements Repository {
  constructor(
    public viewer: Viewer | null,
    private client: SupabaseClient,
    private url: string,
  ) {}
  async list() {
    const { data, error } = await this.client
      .from('cleanup_map')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    check(error);
    return (data as MapRow[]).map(mapCleanup);
  }
  async detail(id: string): Promise<CleanupDetail> {
    const { data: row, error } = await this.client
      .from('cleanup_map')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    check(error);
    if (!row) throw new AppError(404, 'Sammelstelle nicht gefunden.');
    const base = {
      ...mapCleanup(row as MapRow),
      joined: false,
      isReporter: false,
      canReview: false,
      canRespond: false,
      beforePhotoUrl: null,
      afterPhotoUrl: null,
      disposalNote: null,
      reviewReason: null,
      analysis: null,
      submissionAnalysis: null,
    } as CleanupDetail;
    if (!this.viewer) return base;
    const { data: participation, error: participationError } = await this.client
      .from('participations')
      .select('user_id')
      .eq('cleanup_id', id)
      .eq('user_id', this.viewer.id)
      .maybeSingle();
    check(participationError);
    base.joined = !!participation;
    const { data: privateRow, error: privateError } = await this.client
      .from('cleanups')
      .select('reporter_id,before_path,analysis')
      .eq('id', id)
      .maybeSingle();
    check(privateError);
    base.isReporter = privateRow?.reporter_id === this.viewer.id;
    base.canReview = this.viewer.reviewer && !base.joined && !base.isReporter;
    if (privateRow) {
      const { data: submission, error: submissionError } = await this.client
        .from('submissions')
        .select('*')
        .eq('cleanup_id', id)
        .maybeSingle();
      check(submissionError);
      const { data: events, error: eventsError } = await this.client
        .from('review_events')
        .select('reason')
        .eq('cleanup_id', id)
        .order('created_at', { ascending: false })
        .limit(1);
      check(eventsError);
      const sign = async (path: string) => {
        const { data, error } = await this.client.storage
          .from('evidence')
          .createSignedUrl(path, 120);
        check(error);
        return data?.signedUrl ?? null;
      };
      base.beforePhotoUrl = await sign(privateRow.before_path);
      base.afterPhotoUrl = submission
        ? await sign(submission.after_path)
        : null;
      base.disposalNote = submission?.disposal_note ?? null;
      base.reviewReason = events?.[0]?.reason ?? null;
      base.analysis = privateRow.analysis as Analysis | null;
      base.submissionAnalysis = submission?.analysis as Analysis | null;
      base.canRespond =
        row.status === 'needs_info' &&
        submission?.submitter_id === this.viewer.id;
    }
    return base;
  }
  async upload(bytes: Uint8Array, type: string) {
    const viewer = signedIn(this.viewer);
    const ext =
      type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${viewer.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await this.client.storage
      .from('evidence')
      .upload(path, bytes, { contentType: type, upsert: false });
    check(error);
    return path;
  }
  async readPhoto(path: string) {
    signedIn(this.viewer);
    const { data, error } = await this.client.storage
      .from('evidence')
      .download(path);
    check(error);
    if (!data) throw new AppError(404, 'Foto nicht gefunden.');
    return { bytes: new Uint8Array(await data.arrayBuffer()), type: data.type };
  }
  async create(input: Parameters<DemoStoreCreate>[1]) {
    signedIn(this.viewer);
    const { data, error } = await this.client.rpc('create_cleanup', {
      p_title: input.title,
      p_description: input.description,
      p_latitude: input.latitude,
      p_longitude: input.longitude,
      p_before_path: input.photoPath,
    });
    check(error);
    return data as string;
  }
  async recordScreening(id: string, analysis: Analysis) {
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) return; // A missing model integration leaves the report in human safety review.
    const service = createClient(this.url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await service.rpc('record_screening', {
      p_cleanup_id: id,
      p_analysis: analysis,
    });
    check(error);
  }
  async join(id: string) {
    signedIn(this.viewer);
    const { error } = await this.client.rpc('join_cleanup', {
      p_cleanup_id: id,
    });
    check(error);
  }
  async submit(id: string, input: { photoPath: string; disposalNote: string }) {
    signedIn(this.viewer);
    const { error } = await this.client.rpc('submit_cleanup', {
      p_cleanup_id: id,
      p_after_path: input.photoPath,
      p_disposal_note: input.disposalNote,
    });
    check(error);
    // Evidence is already committed. Inference failure must not undo the submission.
    try {
      const { data: cleanup } = await this.client
        .from('cleanups')
        .select('before_path')
        .eq('id', id)
        .single();
      if (!cleanup) return;
      const [after, before] = await Promise.all([
        this.readPhoto(input.photoPath),
        this.readPhoto(cleanup.before_path),
      ]);
      const analysis = await screenPhoto(
        after.bytes,
        after.type,
        before,
        'cleanup_review',
      );
      const secret = process.env.SUPABASE_SECRET_KEY;
      if (secret) {
        const service = createClient(this.url, secret, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { error: analysisError } = await service.rpc(
          'record_submission_analysis',
          {
            p_cleanup_id: id,
            p_after_path: input.photoPath,
            p_analysis: analysis,
          },
        );
        if (analysisError)
          console.error('Submission analysis could not be recorded');
      }
    } catch {
      console.error(
        'Optional image assessment unavailable; evidence remains pending review',
      );
    }
  }
  async review(id: string, input: ReviewInput) {
    signedIn(this.viewer);
    const { error } = await this.client.rpc('review_cleanup', {
      p_cleanup_id: id,
      p_decision: input.decision,
      p_reason: input.reason,
    });
    check(error);
  }
  async progress(): Promise<Progress> {
    const { data: totals, error: totalError } = await this.client
      .from('community_stats')
      .select('approved_cleanups')
      .single();
    check(totalError);
    const { data: leaders, error: leaderError } = await this.client
      .from('leaderboard')
      .select('*')
      .order('approved_participations', { ascending: false })
      .limit(20);
    check(leaderError);
    let count = 0;
    if (this.viewer) {
      const { data, error } = await this.client.rpc(
        'my_approved_participations',
      );
      check(error);
      count = data as number;
    }
    return {
      approvedParticipations: count,
      communityCleanups: totals?.approved_cleanups ?? 0,
      ...getRank(count),
      leaders: (leaders ?? []).map((l) => ({
        displayName: l.display_name,
        approvedParticipations: l.approved_participations,
      })),
    };
  }
  async saveProfile(input: { displayName: string; leaderboardOptIn: boolean }) {
    signedIn(this.viewer);
    const { error } = await this.client.rpc('save_profile', {
      p_display_name: input.displayName,
      p_leaderboard_opt_in: input.leaderboardOptIn,
    });
    check(error);
  }
}
export async function getRepository(request: Request): Promise<Repository> {
  if (process.env.APP_MODE === 'demo') {
    if (process.env.NODE_ENV === 'production')
      throw new AppError(503, 'Demo mode is disabled in production.');
    const name = request.headers.get('x-demo-actor');
    if (name && name !== 'guest' && !demoUsers[name])
      throw new AppError(401, 'Unknown preview identity.');
    const store = getDemoStore();
    return new DemoRepository(
      name && name !== 'guest' ? store.users[name] : null,
    );
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new AppError(503, 'Supabase is not configured. Run npm run doctor.');
  const authorization = request.headers.get('authorization');
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: authorization ? { Authorization: authorization } : {} },
  });
  let viewer: Viewer | null = null;
  if (authorization) {
    const { data, error } = await client.auth.getUser(
      authorization.replace(/^Bearer /i, ''),
    );
    if (error || !data.user) throw new AppError(401, 'Bitte erneut anmelden.');
    const { data: profile, error: profileError } =
      await client.rpc('current_viewer');
    check(profileError);
    viewer = {
      id: data.user.id,
      displayName: profile.display_name,
      reviewer: profile.reviewer,
      leaderboardOptIn: profile.leaderboard_opt_in,
    };
  }
  return new SupabaseRepository(viewer, client, url);
}
