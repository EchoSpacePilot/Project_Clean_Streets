import { randomUUID } from 'node:crypto';
import {
  getRank,
  isJoinable,
  type Analysis,
  type Cleanup,
  type CleanupDetail,
  type Progress,
  type ReviewInput,
  type Viewer,
} from '@clean-streets/contracts';

export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const demoUsers: Record<string, Viewer> = {
  yassir: {
    id: '00000000-0000-4000-8000-000000000001',
    displayName: 'Yassir',
    reviewer: false,
    leaderboardOptIn: true,
  },
  yannick: {
    id: '00000000-0000-4000-8000-000000000002',
    displayName: 'Yannick',
    reviewer: false,
    leaderboardOptIn: true,
  },
  reviewer: {
    id: '00000000-0000-4000-8000-000000000003',
    displayName: 'Unabhängige Prüfung',
    reviewer: true,
    leaderboardOptIn: false,
  },
};
type Entry = Cleanup & {
  submissionAnalysis: Analysis | null;
  reporterId: string;
  participants: Set<string>;
  beforePath: string | null;
  afterPath: string | null;
  submitterId: string | null;
  disposalNote: string | null;
  reviewReason: string | null;
  analysis: Analysis | null;
};
export class DemoStore {
  entries = new Map<string, Entry>();
  uploads = new Map<
    string,
    { bytes: Uint8Array; type: string; ownerId: string }
  >();
  users = structuredClone(demoUsers);
  constructor(seed = true) {
    if (seed) {
      const spots = [
        {
          id: '10000000-0000-4000-8000-000000000001',
          title: 'Eine kleine Runde am Campus',
          description:
            'Verpackungen und Becher auf der Grünfläche. Bitte nur lose Abfälle sammeln.',
          latitude: 50.7565,
          longitude: 6.0964,
          status: 'open' as const,
        },
        {
          id: '10000000-0000-4000-8000-000000000002',
          title: 'Gemeinsam am Westpark',
          description:
            'Eine Sammelaktion am Wegesrand. Hilf mit und dokumentiere die Entsorgung.',
          latitude: 50.7702,
          longitude: 6.0676,
          status: 'in_progress' as const,
        },
        {
          id: '10000000-0000-4000-8000-000000000003',
          title: 'Fundstelle braucht eine Prüfung',
          description:
            'Unbekannte Gegenstände am Behälter. Bitte vorerst nichts einsammeln.',
          latitude: 50.7652,
          longitude: 6.0892,
          status: 'hazard_review' as const,
        },
      ];
      for (const spot of spots)
        this.entries.set(spot.id, {
          ...spot,
          submissionAnalysis: null,
          createdAt: new Date().toISOString(),
          participantCount: 0,
          reporterId: this.users.yannick.id,
          participants: new Set(),
          beforePath: null,
          afterPath: null,
          submitterId: null,
          disposalNote: null,
          reviewReason: null,
          analysis: null,
        });
    }
  }
  list(): Cleanup[] {
    return [...this.entries.values()]
      .filter((e) => e.status !== 'rejected')
      .map((e) => this.publicEntry(e));
  }
  publicEntry(e: Entry): Cleanup {
    const { id, title, description, latitude, longitude, status, createdAt } =
      e;
    return {
      id,
      title,
      description,
      latitude,
      longitude,
      status,
      createdAt,
      participantCount: e.participants.size,
    };
  }
  entry(id: string) {
    const entry = this.entries.get(id);
    if (!entry)
      throw new AppError(404, 'Diese Sammelstelle wurde nicht gefunden.');
    return entry;
  }
  detail(id: string, viewer: Viewer | null): CleanupDetail {
    const e = this.entry(id);
    const joined = !!viewer && e.participants.has(viewer.id);
    const isReporter = e.reporterId === viewer?.id;
    const access = joined || isReporter || !!viewer?.reviewer;
    const imageUrl = (path: string | null) =>
      access && path
        ? `/api/v1/evidence?path=${encodeURIComponent(path)}`
        : null;
    return {
      ...this.publicEntry(e),
      joined,
      isReporter,
      canReview: !!viewer?.reviewer && !joined && !isReporter,
      canRespond: e.status === 'needs_info' && e.submitterId === viewer?.id,
      beforePhotoUrl: imageUrl(e.beforePath),
      afterPhotoUrl: imageUrl(e.afterPath),
      disposalNote: access ? e.disposalNote : null,
      reviewReason: access ? e.reviewReason : null,
      analysis: access ? e.analysis : null,
      submissionAnalysis: access ? e.submissionAnalysis : null,
    };
  }
  upload(viewer: Viewer, bytes: Uint8Array, type: string) {
    const extension =
      type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${viewer.id}/${randomUUID()}.${extension}`;
    this.uploads.set(path, { bytes, type, ownerId: viewer.id });
    return path;
  }
  requireUpload(viewer: Viewer, path: string) {
    if (this.uploads.get(path)?.ownerId !== viewer.id)
      throw new AppError(400, 'Bitte zuerst das Foto vollständig hochladen.');
  }
  create(
    viewer: Viewer,
    input: {
      title: string;
      description: string;
      latitude: number;
      longitude: number;
      photoPath: string;
    },
  ) {
    this.requireUpload(viewer, input.photoPath);
    const prior = [...this.entries.values()].find(
      (e) => e.beforePath === input.photoPath && e.reporterId === viewer.id,
    );
    if (prior) return prior.id;
    const id = randomUUID();
    this.entries.set(id, {
      id,
      submissionAnalysis: null,
      title: input.title,
      description: input.description,
      latitude: input.latitude,
      longitude: input.longitude,
      status: 'hazard_review',
      createdAt: new Date().toISOString(),
      participantCount: 0,
      reporterId: viewer.id,
      participants: new Set(),
      beforePath: input.photoPath,
      afterPath: null,
      submitterId: null,
      disposalNote: null,
      reviewReason: null,
      analysis: null,
    });
    return id;
  }
  recordScreening(id: string, analysis: Analysis) {
    const e = this.entry(id);
    if (e.analysis || e.status !== 'hazard_review') return;
    e.analysis = analysis;
    e.status =
      analysis.source === 'model' && analysis.outcome === 'no_hazard_detected'
        ? 'open'
        : 'hazard_review';
  }
  join(id: string, viewer: Viewer) {
    const e = this.entry(id);
    if (e.participants.has(viewer.id)) return;
    if (!isJoinable(e.status))
      throw new AppError(
        409,
        'Diese Stelle kann gerade nicht angenommen werden.',
      );
    e.participants.add(viewer.id);
    e.status = 'in_progress';
  }
  submit(
    id: string,
    viewer: Viewer,
    input: { photoPath: string; disposalNote: string },
  ) {
    const e = this.entry(id);
    if (!e.participants.has(viewer.id))
      throw new AppError(403, 'Bitte zuerst an der Sammlung teilnehmen.');
    this.requireUpload(viewer, input.photoPath);
    if (input.disposalNote.trim().length < 10)
      throw new AppError(400, 'Bitte die Entsorgung beschreiben.');
    if (
      e.status === 'pending_review' &&
      e.submitterId === viewer.id &&
      e.afterPath === input.photoPath &&
      e.disposalNote === input.disposalNote
    )
      return;
    if (!['in_progress', 'needs_info'].includes(e.status))
      throw new AppError(409, 'Dieser Nachweis wartet bereits auf Prüfung.');
    if (e.status === 'needs_info' && e.submitterId !== viewer.id)
      throw new AppError(
        403,
        'Nur die einreichende Person kann die Rückfrage beantworten.',
      );
    e.afterPath = input.photoPath;
    e.disposalNote = input.disposalNote;
    e.submitterId = viewer.id;
    e.status = 'pending_review';
  }
  review(id: string, viewer: Viewer, input: ReviewInput) {
    const e = this.entry(id);
    if (
      !viewer.reviewer ||
      viewer.id === e.reporterId ||
      e.participants.has(viewer.id)
    )
      throw new AppError(
        403,
        'Eine unabhängige prüfende Person ist erforderlich.',
      );
    if (e.status === 'approved' && input.decision === 'approve') return;
    if (input.decision === 'release_report' && e.status === 'hazard_review')
      e.status = 'open';
    else if (
      input.decision === 'reject' &&
      ['hazard_review', 'pending_review'].includes(e.status)
    )
      e.status = 'rejected';
    else if (
      e.status === 'pending_review' &&
      e.afterPath &&
      e.disposalNote &&
      input.decision === 'approve'
    )
      e.status = 'approved';
    else if (e.status === 'pending_review' && input.decision === 'needs_info')
      e.status = 'needs_info';
    else
      throw new AppError(
        409,
        'Diese Entscheidung passt nicht zum aktuellen Stand.',
      );
    e.reviewReason = input.reason;
  }
  progress(viewer: Viewer | null): Progress {
    const approved = [...this.entries.values()].filter(
      (e) => e.status === 'approved',
    );
    const countFor = (id: string) =>
      approved.filter((e) => e.participants.has(id)).length;
    const count = viewer ? countFor(viewer.id) : 0;
    return {
      approvedParticipations: count,
      communityCleanups: approved.length,
      ...getRank(count),
      leaders: Object.values(this.users)
        .filter((u) => u.leaderboardOptIn && countFor(u.id) > 0)
        .map((u) => ({
          displayName: u.displayName,
          approvedParticipations: countFor(u.id),
        }))
        .sort((a, b) => b.approvedParticipations - a.approvedParticipations),
    };
  }
  evidence(path: string, viewer: Viewer) {
    const upload = this.uploads.get(path);
    if (!upload) throw new AppError(404, 'Foto nicht gefunden.');
    const allowed =
      upload.ownerId === viewer.id ||
      [...this.entries.values()].some(
        (e) =>
          (e.beforePath === path || e.afterPath === path) &&
          (e.reporterId === viewer.id ||
            e.participants.has(viewer.id) ||
            viewer.reviewer),
      );
    if (!allowed) throw new AppError(403, 'Dieses Foto ist privat.');
    return upload;
  }
}
const holder = globalThis as typeof globalThis & {
  cleanStreetsDemo?: DemoStore;
};
export function getDemoStore() {
  return (holder.cleanStreetsDemo ??= new DemoStore());
}
