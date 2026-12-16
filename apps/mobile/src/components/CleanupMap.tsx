import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, UrlTile } from 'react-native-maps';
import { statusLabels } from '@clean-streets/contracts';
import { aachen, type MapProps } from './mapTypes';
import { SpotSymbol } from './SpotSymbol';
import { colors } from './identity';

// Optional OSM raster provider for signed native builds. MapKit/Google Maps
// provide the base when no mobile tile service has been configured.
const tileUrl = process.env.EXPO_PUBLIC_OSM_TILE_URL;

export default function CleanupMap({
  cleanups,
  onSelect,
  pin,
  onPin,
  discovery,
}: MapProps) {
  const nativeTiles = discovery && tileUrl;
  const ref = useRef<MapView>(null);
  const inset = discovery && {
    left: 0,
    right: 0,
    top: 0,
    bottom: discovery.bottom,
  };
  const [height, setHeight] = useState(0);
  const [ready, setReady] = useState(false);
  const fitted = useRef<number | null>(null);
  const initial = pin ?? aachen;
  useEffect(() => {
    if (
      ready &&
      pin &&
      Math.abs(pin.latitude) <= 90 &&
      Math.abs(pin.longitude) <= 180
    )
      ref.current?.animateCamera({ center: pin });
  }, [pin, ready]);
  useEffect(() => {
    if (
      !ready ||
      !height ||
      !discovery ||
      !ref.current ||
      fitted.current === discovery.request
    )
      return;
    const { focus, location, request, top, bottom } = discovery;
    // Android already subtracts mapPadding from the camera viewport.
    const yOffset = Platform.OS === 'android' ? 0 : bottom;
    const target =
      focus === 'location' && location
        ? location
        : cleanups.length === 1
          ? cleanups[0]
          : undefined;
    if (target) {
      ref.current.animateToRegion(
        {
          latitude:
            target.latitude - ((yOffset - top) / Math.max(1, height)) * 0.004,
          longitude: target.longitude,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        },
        300,
      );
    } else if (cleanups.length) {
      ref.current.fitToCoordinates(
        cleanups.map(({ latitude, longitude }) => ({ latitude, longitude })),
        {
          edgePadding: {
            left: 56,
            right: 70,
            top: top + 87,
            bottom: yOffset + 62,
          },
          animated: request !== 0,
        },
      );
    } else return;
    fitted.current = request;
  }, [cleanups, discovery, ready, height]);
  return (
    <View
      style={
        discovery
          ? StyleSheet.absoluteFill
          : { height: 300, borderRadius: 22, overflow: 'hidden' }
      }
      onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
    >
      <MapView
        ref={ref}
        style={StyleSheet.absoluteFill}
        onMapReady={() => setReady(true)}
        initialRegion={{
          ...initial,
          latitudeDelta: pin ? 0.008 : 0.035,
          longitudeDelta: pin ? 0.008 : 0.035,
        }}
        mapPadding={Platform.OS === 'android' ? inset : undefined}
        appleLogoInsets={
          inset && { ...inset, left: 12, bottom: inset.bottom + 5 }
        }
        legalLabelInsets={
          inset && { ...inset, left: 80, bottom: inset.bottom + 5 }
        }
        toolbarEnabled={false}
        showsCompass={false}
        rotateEnabled={false}
        mapType={nativeTiles && Platform.OS === 'android' ? 'none' : 'standard'}
        onPress={(e) => {
          if (e.nativeEvent.action === 'marker-press') return;
          if (onPin)
            onPin(
              e.nativeEvent.coordinate.latitude,
              e.nativeEvent.coordinate.longitude,
            );
          else discovery?.onBackground();
        }}
      >
        {nativeTiles && (
          <UrlTile
            urlTemplate={nativeTiles}
            maximumZ={19}
            shouldReplaceMapContent
          />
        )}
        {cleanups.map((item) => (
          <Marker
            key={item.id}
            coordinate={{ latitude: item.latitude, longitude: item.longitude }}
            accessibilityLabel={item.title + ' · ' + statusLabels[item.status]}
            anchor={{ x: 0.5, y: 0.94 }}
            centerOffset={{ x: 0, y: -25 }}
            onPress={() => onSelect?.(item.id)}
          >
            <SpotSymbol pin status={item.status} />
          </Marker>
        ))}
        {pin && (
          <Marker
            coordinate={pin}
            draggable
            pinColor={colors.ink}
            onDragEnd={(e) =>
              onPin?.(
                e.nativeEvent.coordinate.latitude,
                e.nativeEvent.coordinate.longitude,
              )
            }
          />
        )}
        {discovery?.location && (
          <Marker
            coordinate={discovery.location}
            anchor={{ x: 0.5, y: 0.5 }}
            accessibilityLabel="Dein Standort"
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: '#126AF4',
                borderWidth: 3,
                borderColor: 'white',
              }}
            />
          </Marker>
        )}
      </MapView>
    </View>
  );
}
