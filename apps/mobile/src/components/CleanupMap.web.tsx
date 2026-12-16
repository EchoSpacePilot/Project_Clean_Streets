import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { divIcon, latLngBounds } from 'leaflet';
import {
  CircleMarker,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { View, StyleSheet } from 'react-native';
import { statusLabels, type Cleanup } from '@clean-streets/contracts';
import { aachen, type MapProps, type Point } from './mapTypes';
import { colors } from './identity';
import { SpotSymbol } from './SpotSymbol';
import 'leaflet/dist/leaflet.css';
import './map.css';

const coords = (p: Point): [number, number] => [p.latitude, p.longitude];

function Spot({
  item,
  onSelect,
}: {
  item: Cleanup;
  onSelect: MapProps['onSelect'];
}) {
  const [node] = useState(() => document.createElement('div'));
  const [icon] = useState(() =>
    divIcon({
      className: 'street-pin',
      html: node,
      iconSize: [52, 56],
      iconAnchor: [26, 53],
    }),
  );
  function select() {
    onSelect?.(item.id);
  }
  return (
    <>
      <Marker
        icon={icon}
        position={coords(item)}
        title={item.title + ' · ' + statusLabels[item.status]}
        eventHandlers={{
          click: select,
          keypress: (e) => {
            if (e.originalEvent.key === 'Enter') select();
          },
        }}
      />
      {createPortal(<SpotSymbol pin status={item.status} />, node)}
    </>
  );
}

function Camera({ cleanups, pin, onPin, discovery }: MapProps) {
  const map = useMap();
  const fitted = useRef<number | null>(null);
  useMapEvents({
    click: ({ latlng }) => {
      if (onPin) onPin(latlng.lat, latlng.lng);
      else discovery?.onBackground();
    },
  });
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  useEffect(() => {
    if (
      pin &&
      Number.isFinite(pin.latitude) &&
      Math.abs(pin.latitude) <= 90 &&
      Math.abs(pin.longitude) <= 180
    ) {
      map.panTo(coords(pin));
    }
  }, [map, pin]);
  useEffect(() => {
    if (!discovery || fitted.current === discovery.request) return;
    const { top, bottom, location, focus, request } = discovery;
    if (focus === 'location' && location) {
      const zoom = 16;
      const center = map.project(coords(location), zoom);
      center.y += (bottom - top) / 2;
      map.setView(map.unproject(center, zoom), zoom);
    } else if (cleanups.length) {
      const bounds = latLngBounds(cleanups.map(coords));
      map.fitBounds(bounds, {
        paddingTopLeft: [56, top + 87],
        paddingBottomRight: [70, bottom + 62],
        maxZoom: 16,
        animate: false,
      });
    } else return;
    fitted.current = request;
  }, [cleanups, discovery, map]);
  return null;
}

export default function CleanupMap(props: MapProps) {
  const { cleanups, pin, onSelect, discovery } = props;
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <View
      style={
        discovery
          ? StyleSheet.absoluteFill
          : { height: 300, borderRadius: 22, overflow: 'hidden' }
      }
    >
      {ready && (
        <MapContainer
          className="streets-map"
          center={coords(pin ?? aachen)}
          zoom={pin ? 16 : 13}
          zoomSnap={0.25}
          zoomControl={!discovery}
          scrollWheelZoom={!!discovery}
          attributionControl={!discovery}
          style={{ width: '100%', height: '100%' }}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <Camera {...props} />
          {cleanups.map((item) => (
            <Spot key={item.id} item={item} onSelect={onSelect} />
          ))}
          {pin && (
            <CircleMarker
              center={coords(pin)}
              radius={10}
              interactive={false}
              pathOptions={{
                color: 'white',
                fillColor: colors.ink,
                weight: 3,
                fillOpacity: 1,
              }}
            />
          )}
          {discovery?.location && (
            <CircleMarker
              center={coords(discovery.location)}
              radius={9}
              interactive={false}
              pathOptions={{
                color: 'white',
                fillColor: '#126AF4',
                weight: 3,
                fillOpacity: 1,
              }}
            />
          )}
        </MapContainer>
      )}
    </View>
  );
}
