import { describe, expect, it } from 'vitest';
import { DemoStore, demoUsers } from '../apps/web/src/server/demo-store';
const analysis = {
  schemaVersion: '1' as const,
  task: 'screening' as const,
  outcome: 'inconclusive' as const,
  source: 'unconfigured' as const,
  confidence: null,
  modelVersion: null,
  explanation: 'No model connected',
};
describe('local preview follows the permission and retry rules', () => {
  it('keeps an unknown report in safety review and requires complete evidence', () => {
    const store = new DemoStore(false);
    const reporter = demoUsers.yassir;
    const reviewer = demoUsers.reviewer;
    const path = store.upload(reporter, new Uint8Array([1]), 'image/jpeg');
    const id = store.create(reporter, {
      title: 'Am Campus',
      description: 'Becher neben dem Weg',
      latitude: 50.7,
      longitude: 6.1,
      photoPath: path,
    });
    store.recordScreening(id, analysis);
    expect(() => store.join(id, reporter)).toThrow();
    store.review(id, reviewer, {
      decision: 'release_report',
      reason: 'Unbedenkliche Verpackungen vor Ort geprüft',
    });
    store.join(id, reporter);
    store.join(id, reporter);
    expect(store.detail(id, reporter).participantCount).toBe(1);
    expect(() =>
      store.submit(id, reporter, {
        photoPath: 'missing',
        disposalNote: 'In geeignete Behälter gegeben',
      }),
    ).toThrow();
    expect(store.detail(id, reporter).status).toBe('in_progress');
    const after = store.upload(reporter, new Uint8Array([2]), 'image/jpeg');
    store.submit(id, reporter, {
      photoPath: after,
      disposalNote: 'In geeignete Behälter gegeben',
    });
    expect(() =>
      store.review(
        id,
        { ...reporter, reviewer: true },
        { decision: 'approve', reason: 'Sieht sauber aus' },
      ),
    ).toThrow();
    store.review(id, reviewer, {
      decision: 'needs_info',
      reason: 'Bitte genauer beschreiben, welcher Behälter',
    });
    expect(store.detail(id, reporter).canRespond).toBe(true);
    store.submit(id, reporter, {
      photoPath: after,
      disposalNote: 'Verpackungen im gelben Behälter entsorgt',
    });
    store.review(id, reviewer, {
      decision: 'approve',
      reason: 'Nachweise vollständig und nachvollziehbar',
    });
    store.review(id, reviewer, {
      decision: 'approve',
      reason: 'Nachweise vollständig und nachvollziehbar',
    });
    expect(store.progress(reporter).communityCleanups).toBe(1);
    expect(store.progress(reporter).approvedParticipations).toBe(1);
    expect(store.detail(id, null).beforePhotoUrl).toBeNull();
  });
});
