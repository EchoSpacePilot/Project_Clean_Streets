import { z } from 'zod';

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const CITY_REPORT_URL =
  'https://serviceportal.aachen.de/de/suche/-/vr-bis-detail/dienstleistung/5802006/show';
export const cleanupStatus = z.enum([
  'hazard_review',
  'open',
  'in_progress',
  'pending_review',
  'needs_info',
  'approved',
  'rejected',
]);
export type CleanupStatus = z.infer<typeof cleanupStatus>;
export const statusLabels: Record<CleanupStatus, string> = {
  hazard_review: 'Sicherheitsprüfung',
  open: 'Offen',
  in_progress: 'In Arbeit',
  pending_review: 'In Prüfung',
  needs_info: 'Rückfrage',
  approved: 'Bestätigt',
  rejected: 'Abgelehnt',
};
export const reportInput = z.object({
  title: z.string().trim().min(5).max(100),
  description: z.string().trim().min(10).max(1500),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  photoPath: z.string().min(1).max(400),
});
export const submissionInput = z.object({
  photoPath: z.string().min(1).max(400),
  disposalNote: z.string().trim().min(10).max(1500),
});
export const reviewInput = z.object({
  decision: z.enum(['approve', 'needs_info', 'reject', 'release_report']),
  reason: z.string().trim().min(5).max(1500),
});
export type ReviewInput = z.infer<typeof reviewInput>;
export const profileInput = z.object({
  displayName: z.string().trim().min(2).max(40),
  leaderboardOptIn: z.boolean(),
});
export const analysisSchema = z
  .object({
    schemaVersion: z.literal('1'),
    task: z.enum(['screening', 'cleanup_review']),
    outcome: z.enum([
      'no_hazard_detected',
      'potential_hazard',
      'likely_cleaner',
      'litter_visible',
      'inconclusive',
    ]),
    confidence: z.number().min(0).max(1).nullable(),
    modelVersion: z.string().nullable(),
    source: z.enum(['model', 'unconfigured']),
    explanation: z.string(),
  })
  .refine((value) => {
    const allowed =
      value.task === 'screening'
        ? ['no_hazard_detected', 'potential_hazard', 'inconclusive']
        : ['likely_cleaner', 'litter_visible', 'inconclusive'];
    return (
      allowed.includes(value.outcome) &&
      (value.source !== 'unconfigured' ||
        (value.outcome === 'inconclusive' &&
          value.confidence === null &&
          value.modelVersion === null))
    );
  }, 'Analysis task, source and outcome must be consistent.');
export type Analysis = z.infer<typeof analysisSchema>;
export type Cleanup = {
  id: string;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  status: CleanupStatus;
  createdAt: string;
  participantCount: number;
};
export type CleanupDetail = Cleanup & {
  joined: boolean;
  isReporter: boolean;
  canReview: boolean;
  canRespond: boolean;
  beforePhotoUrl: string | null;
  afterPhotoUrl: string | null;
  disposalNote: string | null;
  reviewReason: string | null;
  analysis: Analysis | null;
  submissionAnalysis: Analysis | null;
};
export type Viewer = {
  id: string;
  displayName: string;
  reviewer: boolean;
  leaderboardOptIn: boolean;
};
export type Leader = { displayName: string; approvedParticipations: number };
export type Progress = {
  approvedParticipations: number;
  communityCleanups: number;
  rank: string;
  nextRank: string | null;
  remaining: number;
  leaders: Leader[];
};
export function getRank(count: number) {
  if (count >= 10)
    return { rank: 'Street Guardian', nextRank: null, remaining: 0 };
  if (count >= 3)
    return {
      rank: 'Nachbarschaftsheld',
      nextRank: 'Street Guardian',
      remaining: 10 - count,
    };
  if (count >= 1)
    return {
      rank: 'Clean Helper',
      nextRank: 'Nachbarschaftsheld',
      remaining: 3 - count,
    };
  return { rank: 'Newcomer', nextRank: 'Clean Helper', remaining: 1 };
}
export function isJoinable(status: CleanupStatus) {
  return status === 'open' || status === 'in_progress';
}
export function distanceMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
