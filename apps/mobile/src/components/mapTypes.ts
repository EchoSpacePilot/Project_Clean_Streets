import type { Cleanup } from '@clean-streets/contracts';

export type Point = Pick<Cleanup, 'latitude' | 'longitude'>;
export const aachen = { latitude: 50.767, longitude: 6.085 };
export type MapProps = {
  cleanups: Cleanup[];
  onSelect?: (id: string) => void;
  pin?: Point;
  onPin?: (latitude: number, longitude: number) => void;
  // The discovery map fills the screen. The reporting form keeps an inline pin picker.
  discovery?: {
    top: number;
    bottom: number;
    location?: Point;
    focus: 'spots' | 'location';
    request: number;
    onBackground: () => void;
  };
};
