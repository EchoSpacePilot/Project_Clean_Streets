import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import ArrowPathIcon from 'react-native-heroicons/outline/ArrowPathIcon';
import ChevronDownIcon from 'react-native-heroicons/outline/ChevronDownIcon';
import ChevronUpIcon from 'react-native-heroicons/outline/ChevronUpIcon';
import ChevronRightIcon from 'react-native-heroicons/outline/ChevronRightIcon';
import UsersIcon from 'react-native-heroicons/outline/UsersIcon';
import CameraIcon from 'react-native-heroicons/solid/CameraIcon';
import { statusLabels, type Cleanup } from '@clean-streets/contracts';
import { colors, type } from './identity';
import { SpotSymbol, spotStyle } from './SpotSymbol';

type Position = 'closed' | 'peek' | 'open';
const closedHeight = 144;
const peekHeight = 250;
const barHeight = 112;

// Keep the map's visible area and the sheet's resting height in sync.
export function useNearbySheet(screenHeight: number) {
  const [position, setPosition] = useState<Position>('peek');
  const [listHeight, setListHeight] = useState<number>();
  const compact = screenHeight < 520;
  const limit = Math.max(closedHeight, screenHeight - 104);
  const maxHeight = Math.min(
    limit,
    Math.max(peekHeight, closedHeight + (listHeight ?? limit)),
  );
  const current = compact && position === 'peek' ? 'closed' : position;
  const target =
    current === 'open'
      ? maxHeight
      : current === 'peek'
        ? peekHeight
        : closedHeight;
  return {
    position: current,
    setPosition,
    compact,
    target,
    maxHeight,
    setListHeight,
  };
}
const spring = {
  useNativeDriver: false,
  damping: 32,
  stiffness: 300,
  mass: 0.9,
  overshootClamping: true,
};

function Place({
  item,
  compact,
  select,
}: {
  item: Cleanup;
  compact: boolean;
  select: (id: string) => void;
}) {
  const { text, fill } = spotStyle[item.status];
  return (
    <Pressable
      onPress={() => select(item.id)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.place, pressed && styles.pressed]}
    >
      <SpotSymbol status={item.status} />
      <View style={styles.info}>
        <View style={styles.meta}>
          <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: fill }]} />
            <Text style={[styles.caption, { color: text }]}>
              {statusLabels[item.status]}
            </Text>
          </View>
          <View style={styles.status}>
            <UsersIcon color={colors.muted} size={15} strokeWidth={2} />
            <Text style={styles.caption}>{item.participantCount} dabei</Text>
          </View>
        </View>
        <Text
          style={[styles.title, compact && styles.compactTitle]}
          numberOfLines={compact ? 1 : undefined}
        >
          {item.title}
        </Text>
        <Text
          style={styles.description}
          numberOfLines={compact ? 2 : undefined}
        >
          {item.description}
        </Text>
      </View>
      <ChevronRightIcon color={colors.muted} size={17} strokeWidth={2.2} />
    </Pressable>
  );
}

type Props = {
  items: Cleanup[];
  panel: ReturnType<typeof useNearbySheet>;
  busy: boolean;
  error: string;
  onRefresh: () => void;
  onReport: () => void;
  onSelect: (id: string) => void;
  children: React.ReactNode;
};

export default function NearbySheet({
  items,
  panel,
  busy,
  error,
  onRefresh,
  onReport,
  onSelect,
  children,
}: Props) {
  const { position, setPosition, target, maxHeight, compact, setListHeight } =
    panel;
  const [dragging, setDragging] = useState(false);
  const { width } = useWindowDimensions();
  const wide = width >= 1080;
  const expanded = position === 'open';
  const height = useRef(new Animated.Value(target)).current;
  const start = useRef(target);
  const moved = useRef(false);
  useEffect(() => {
    const animation = Animated.spring(height, { ...spring, toValue: target });
    animation.start();
    return () => animation.stop();
  }, [height, target]);
  function toggle() {
    setPosition(expanded ? 'peek' : 'open');
  }
  const pan = useMemo(() => {
    function snap(next: Position) {
      setDragging(false);
      if (position === next) {
        Animated.spring(height, { ...spring, toValue: target }).start();
      } else setPosition(next);
    }
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dy) > 5 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        moved.current = true;
        setDragging(true);
        height.stopAnimation((v) => {
          start.current = v;
        });
      },
      onPanResponderMove: (_, g) =>
        height.setValue(
          Math.min(maxHeight, Math.max(closedHeight, start.current - g.dy)),
        ),
      onPanResponderRelease: (_, g) => {
        const next = start.current - g.dy;
        if (g.dy < -30 || g.vy < -0.5)
          snap(
            position === 'closed' &&
              !compact &&
              next < (peekHeight + maxHeight) / 2
              ? 'peek'
              : 'open',
          );
        else if (g.dy > 30 || g.vy > 0.5)
          snap(expanded && next > closedHeight + 42 ? 'peek' : 'closed');
        else snap(position);
      },
      onPanResponderTerminate: () => snap(position),
    });
  }, [compact, expanded, height, maxHeight, position, setPosition, target]);
  const Expand = expanded ? ChevronDownIcon : ChevronUpIcon;
  const collapsed = position === 'closed';
  return (
    <Animated.View
      style={[
        styles.sheet,
        { height: wide ? height : Animated.add(height, barHeight) },
      ]}
      pointerEvents="box-none"
    >
      <View
        style={[styles.mapBar, wide && styles.wideMapBar]}
        pointerEvents="box-none"
      >
        {children}
      </View>
      <View style={styles.paper}>
        <View style={styles.header} {...pan.panHandlers}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={
              expanded
                ? 'In deiner Nähe verkleinern'
                : 'In deiner Nähe vergrößern'
            }
            onPointerDown={(event) => {
              // Keep the grab handle in control when the pointer crosses the map.
              if (
                Platform.OS === 'web' &&
                typeof event.currentTarget !== 'number'
              )
                event.currentTarget.setPointerCapture(
                  event.nativeEvent.pointerId,
                );
            }}
            onPressIn={() => {
              moved.current = false;
            }}
            onPress={() => {
              if (!moved.current) toggle();
            }}
            style={styles.heading}
          >
            <Text style={styles.headingText}>In deiner Nähe</Text>
            <Text style={styles.count}>{items.length}</Text>
          </Pressable>
          <View pointerEvents="none" style={styles.handle} />
          <Pressable
            accessibilityLabel="Aktualisieren"
            accessibilityRole="button"
            disabled={busy}
            onPress={onRefresh}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            {busy ? (
              <ActivityIndicator color={colors.ink} size="small" />
            ) : (
              <ArrowPathIcon color={colors.ink} size={21} strokeWidth={2} />
            )}
          </Pressable>
          <Pressable
            accessibilityLabel={
              expanded ? 'Liste verkleinern' : 'Alle Sammelstellen anzeigen'
            }
            accessibilityRole="button"
            onPress={toggle}
            style={styles.action}
          >
            <View style={styles.expand}>
              <Expand size={18} color={colors.ink} strokeWidth={2.4} />
            </View>
          </Pressable>
        </View>
        <View style={styles.body}>
          {(!collapsed || dragging) &&
            (error || (!items.length && !busy) ? (
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.notice, !!error && { color: colors.danger }]}
              >
                {error || 'Aktuell gibt es keine offenen Sammelstellen.'}
              </Text>
            ) : expanded || dragging ? (
              <ScrollView
                key={expanded ? 'full' : 'drag'}
                onContentSizeChange={(_, size) => {
                  if (expanded && !dragging) setListHeight(Math.ceil(size));
                }}
                contentContainerStyle={styles.list}
                showsVerticalScrollIndicator
              >
                {items.map((item) => (
                  <Place
                    key={item.id}
                    item={item}
                    compact={false}
                    select={onSelect}
                  />
                ))}
              </ScrollView>
            ) : (
              items[0] && <Place item={items[0]} compact select={onSelect} />
            ))}
        </View>
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={onReport}
            style={({ pressed }) => [
              styles.report,
              pressed && { opacity: 0.82 },
            ]}
          >
            <CameraIcon color={colors.ink} size={23} />
            <Text style={styles.reportText}>Müllstelle melden</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  mapBar: { height: barHeight },
  wideMapBar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  paper: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: 'white',
    boxShadow: '0px -3px 20px rgba(16,31,53,.13)',
  },
  header: {
    height: 68,
    paddingRight: 12,
    alignItems: 'center',
    flexDirection: 'row',
    ...(Platform.OS === 'web' && {
      touchAction: 'none',
      userSelect: 'none' as const,
    }),
  },
  handle: {
    position: 'absolute',
    top: 10,
    left: '50%',
    marginLeft: -20,
    width: 40,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#CED4DD',
  },
  heading: {
    paddingLeft: 20,
    paddingTop: 14,
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  headingText: {
    fontSize: 23,
    letterSpacing: -0.9,
    color: colors.ink,
    fontFamily: type.title,
    flexShrink: 1,
  },
  count: {
    fontSize: 13,
    fontFamily: type.bold,
    color: colors.ink,
    backgroundColor: '#EDF0F4',
    paddingHorizontal: 8,
    lineHeight: 23,
    borderRadius: 12,
    overflow: 'hidden',
  },
  action: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    borderRadius: 22,
  },
  expand: {
    backgroundColor: '#EDF0F4',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, overflow: 'hidden' },
  list: { paddingBottom: 8 },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  pressed: { backgroundColor: colors.background },
  info: { flex: 1, gap: 3 },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 12,
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: type.bold,
    color: colors.muted,
  },
  title: {
    fontFamily: type.title,
    letterSpacing: -0.5,
    fontSize: 17,
    lineHeight: 22,
    color: colors.ink,
  },
  compactTitle: { fontSize: 16 },
  description: {
    fontFamily: type.body,
    fontSize: 14,
    lineHeight: 18,
    color: colors.muted,
  },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: 'white',
  },
  report: {
    height: 54,
    borderRadius: 18,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  reportText: {
    fontFamily: type.title,
    color: colors.ink,
    fontSize: 17,
    letterSpacing: -0.4,
  },
  notice: {
    color: colors.muted,
    paddingHorizontal: 20,
    paddingTop: 8,
    fontSize: 15,
    fontFamily: type.body,
  },
});
