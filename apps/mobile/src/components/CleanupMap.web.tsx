import { useEffect, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMapEvents,
} from 'react-leaflet';
import { Text, View } from 'react-native';
import type { Cleanup } from '@clean-streets/contracts';
import 'leaflet/dist/leaflet.css';
type Props = {
  cleanups: Cleanup[];
  onSelect?: (id: string) => void;
  pin?: { latitude: number; longitude: number };
  onPin?: (latitude: number, longitude: number) => void;
};
function PinEvents({ onPin }: Pick<Props, 'onPin'>) {
  useMapEvents({ click: (e) => onPin?.(e.latlng.lat, e.latlng.lng) });
  return null;
}
export default function CleanupMap({ cleanups, onSelect, pin, onPin }: Props) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready)
    return (
      <View style={{ height: 300 }}>
        <Text>Karte wird geladen …</Text>
      </View>
    );
  return (
    <View style={{ height: 300, borderRadius: 22, overflow: 'hidden' }}>
      <MapContainer
        center={pin ? [pin.latitude, pin.longitude] : [50.767, 6.085]}
        zoom={14}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <PinEvents onPin={onPin} />
        {cleanups.map((c) => (
          <CircleMarker
            key={c.id}
            center={[c.latitude, c.longitude]}
            radius={10}
            pathOptions={{
              fillColor:
                c.status === 'hazard_review'
                  ? '#CA7B37'
                  : c.status === 'approved'
                    ? '#83AA68'
                    : '#176B4B',
              fillOpacity: 1,
              color: 'white',
              weight: 3,
            }}
            eventHandlers={{ click: () => onSelect?.(c.id) }}
          >
            <Popup>{c.title}</Popup>
          </CircleMarker>
        ))}
        {pin && (
          <CircleMarker
            center={[pin.latitude, pin.longitude]}
            radius={9}
            pathOptions={{
              color: '#183C32',
              fillColor: '#DAF37E',
              fillOpacity: 1,
            }}
          />
        )}
      </MapContainer>
    </View>
  );
}
