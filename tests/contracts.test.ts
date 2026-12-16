import { describe, expect, it } from 'vitest';
import {
  getRank,
  reportInput,
  submissionInput,
} from '@clean-streets/contracts';
describe('MVP input contracts', () => {
  it('requires both a saved photo and a disposal note', () => {
    expect(
      submissionInput.safeParse({
        photoPath: '',
        disposalNote: 'Ordnungsgemäß entsorgt',
      }).success,
    ).toBe(false);
    expect(
      submissionInput.safeParse({
        photoPath: 'user/photo.jpg',
        disposalNote: '',
      }).success,
    ).toBe(false);
  });
  it('rejects invalid coordinates and derives progress only from approved count', () => {
    expect(
      reportInput.safeParse({
        title: 'Ein Fund',
        description: 'Eine Beschreibung',
        latitude: 91,
        longitude: 6,
        photoPath: 'x.jpg',
      }).success,
    ).toBe(false);
    expect(getRank(0).rank).toBe('Newcomer');
    expect(getRank(3).rank).toBe('Nachbarschaftsheld');
  });
});
