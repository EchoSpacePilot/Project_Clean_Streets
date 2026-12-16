import { StyleSheet, View } from 'react-native';
import type { CleanupStatus } from '@clean-streets/contracts';
import TrashIcon from 'react-native-heroicons/solid/TrashIcon';
import UsersIcon from 'react-native-heroicons/solid/UsersIcon';
import ExclamationTriangleIcon from 'react-native-heroicons/solid/ExclamationTriangleIcon';
import ClockIcon from 'react-native-heroicons/solid/ClockIcon';
import CheckIcon from 'react-native-heroicons/solid/CheckIcon';
import { colors } from './identity';

const review = {
  icon: ClockIcon,
  fill: '#D5C9FF',
  wash: '#F0ECFF',
  text: '#5D439F',
};
export const spotStyle = {
  open: {
    icon: TrashIcon,
    fill: colors.orange,
    wash: '#FFECE3',
    text: colors.orangeDark,
  },
  in_progress: {
    icon: UsersIcon,
    fill: '#59B5FF',
    wash: '#E0F1FF',
    text: '#16588E',
  },
  hazard_review: {
    icon: ExclamationTriangleIcon,
    fill: '#FFD046',
    wash: '#FFF3C9',
    text: '#855100',
  },
  pending_review: review,
  needs_info: review,
  approved: {
    icon: CheckIcon,
    fill: '#44D6A4',
    wash: '#DDF7ED',
    text: '#086448',
  },
  rejected: review,
} satisfies Record<CleanupStatus, typeof review>;

export function SpotSymbol({
  status,
  pin = false,
}: {
  status: CleanupStatus;
  pin?: boolean;
}) {
  const { icon: Icon, fill, wash, text } = spotStyle[status];
  if (!pin)
    return (
      <View style={[styles.tile, { backgroundColor: wash }]}>
        <Icon color={text} size={24} />
      </View>
    );
  return (
    <View style={styles.pin}>
      <View style={styles.shadow} />
      <View style={[styles.drop, { backgroundColor: fill }]} />
      <Icon color={colors.ink} size={23} />
    </View>
  );
}
const styles = StyleSheet.create({
  tile: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pin: { width: 52, height: 56, alignItems: 'center', paddingTop: 12 },
  shadow: {
    position: 'absolute',
    bottom: 0,
    width: 18,
    height: 6,
    backgroundColor: 'rgba(16,31,53,0.24)',
    borderRadius: 9,
  },
  drop: {
    position: 'absolute',
    top: 2,
    width: 44,
    height: 44,
    borderRadius: 23,
    borderBottomRightRadius: 7,
    transform: [{ rotate: '45deg' }],
    borderWidth: 3,
    borderColor: 'white',
    boxShadow: '2px 2px 5px rgba(16,31,53,0.35)',
  },
});
