import { View, Text, Pressable } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import type { Cleanup } from '@clean-streets/contracts';
import { colors } from './ui';
type Props = {
  cleanups: Cleanup[];
  onSelect?: (id: string) => void;
  pin?: { latitude: number; longitude: number };
  onPin?: (latitude: number, longitude: number) => void;
};
export default function CleanupMap({ cleanups, onSelect, pin, onPin }: Props) {
  return (
    <View style={{ height: 300, borderRadius: 22, overflow: 'hidden' }}>
      <MapView
        style={{ flex: 1 }}
        initialRegion={{
          latitude: pin?.latitude ?? 50.767,
          longitude: pin?.longitude ?? 6.085,
          latitudeDelta: 0.035,
          longitudeDelta: 0.035,
        }}
        onPress={(e) =>
          onPin?.(
            e.nativeEvent.coordinate.latitude,
            e.nativeEvent.coordinate.longitude,
          )
        }
      >
        {cleanups.map((c) => (
          <Marker
            key={c.id}
            coordinate={{ latitude: c.latitude, longitude: c.longitude }}
            title={c.title}
            pinColor={c.status === 'hazard_review' ? '#CA7B37' : colors.green}
            onPress={() => onSelect?.(c.id)}
          />
        ))}
        {pin && (
          <Marker
            coordinate={pin}
            draggable
            onDragEnd={(e) =>
              onPin?.(
                e.nativeEvent.coordinate.latitude,
                e.nativeEvent.coordinate.longitude,
              )
            }
          />
        )}
      </MapView>
      <Pressable
        accessibilityRole="text"
        style={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          backgroundColor: 'white',
          borderRadius: 10,
          padding: 5,
        }}
      >
        <Text style={{ fontSize: 12 }}>Tippen, um einen Ort auszuwählen</Text>
      </Pressable>
    </View>
  );
}
