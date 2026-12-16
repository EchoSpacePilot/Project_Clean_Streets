import { Pressable, StyleSheet, Text, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import ArrowRightIcon from 'react-native-heroicons/outline/ArrowRightIcon';
import { colors, type } from './identity';

export const reportHeight = 62;

function Camera({ pressed }: { pressed: boolean }) {
  return (
    <Svg width={64} height={54} viewBox="0 0 64 54" aria-hidden>
      <G transform={pressed ? 'translate(0 1)' : 'rotate(-10 29 30)'}>
        <G stroke={colors.ink} strokeWidth={2.6} strokeLinejoin="round">
          <Rect x={7} y={18} width={44} height={29} rx={7} fill={colors.ink} />
          <Rect x={12} y={12} width={9} height={6} rx={2} fill={colors.green} />
          <Path
            d="M14 16h10l3-5h11l3 5h4q6 0 6 6v16q0 6-6 6H14q-7 0-7-7V23q0-7 7-7Z"
            fill={colors.white}
          />
          <Path d="M7 25h44v12q0 7-7 7H14q-7 0-7-7Z" fill="#41CC80" />
          <Circle cx={30} cy={30} r={11.5} fill={colors.white} />
        </G>
        <Circle cx={30} cy={30} r={8} fill={colors.ink} />
        <Circle
          cx={28}
          cy={28}
          r={3}
          fill={pressed ? colors.white : colors.lime}
        />
        <Circle cx={45} cy={21} r={2} fill={colors.ink} />
        <Path
          d="M12 30v5m3-5v5"
          stroke={colors.ink}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </G>
      {pressed ? (
        <Path
          d="m51 2 2 7 8 2-8 2-2 8-2-8-7-2 7-2Z"
          fill={colors.white}
          stroke={colors.ink}
          strokeWidth={2}
        />
      ) : (
        <Path
          d="M44 7 45 3m5 7 5-6m0 11 6-1"
          stroke={colors.ink}
          strokeWidth={2.8}
          strokeLinecap="round"
        />
      )}
    </Svg>
  );
}

export function ReportButton({ onPress }: { onPress: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Müllstelle melden"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      {({ pressed }) => (
        <>
          <Camera pressed={pressed} />
          <Text
            style={[styles.label, compact && styles.compactLabel]}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            numberOfLines={1}
          >
            Müllstelle melden
          </Text>
          {!compact && (
            <ArrowRightIcon color={colors.ink} size={24} strokeWidth={2.4} />
          )}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: reportHeight,
    borderRadius: reportHeight / 2,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingLeft: 12,
    paddingRight: 20,
    gap: 8,
    boxShadow: '0px 3px 0px #105235',
  },
  pressed: {
    transform: [{ translateY: 3 }],
    boxShadow: 'none',
  },
  label: {
    fontFamily: type.display,
    color: colors.ink,
    fontSize: 16,
    letterSpacing: -0.65,
    textAlign: 'center',
    flexShrink: 1,
    marginRight: 8,
  },
  compactLabel: { fontSize: 15, marginRight: 0 },
});
