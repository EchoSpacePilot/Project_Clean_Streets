import { useState, type PropsWithChildren } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { statusLabels, type CleanupStatus } from '@clean-streets/contracts';
import { demoMode } from '../lib/api';

export const colors = {
  ink: '#163B32',
  green: '#176B4B',
  lime: '#DBF486',
  background: '#F4F7F5',
  muted: '#63776E',
  line: '#DDE6E0',
  danger: '#A5492C',
  white: '#FFFFFF',
};
export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: {
    padding: 22,
    gap: 18,
    paddingBottom: 36,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
  },
  title: {
    color: colors.ink,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1,
  },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  heading: { color: colors.ink, fontSize: 21, fontWeight: '700' },
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  card: {
    backgroundColor: colors.white,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  input: {
    backgroundColor: 'white',
    color: colors.ink,
    borderRadius: 14,
    borderColor: colors.line,
    borderWidth: 1,
    padding: 15,
    fontSize: 16,
    minHeight: 52,
  },
  error: {
    padding: 14,
    backgroundColor: '#FFF0E8',
    color: colors.danger,
    borderRadius: 12,
    fontSize: 15,
    lineHeight: 22,
  },
  chip: {
    alignSelf: 'flex-start',
    borderRadius: 30,
    paddingVertical: 6,
    paddingHorizontal: 11,
    backgroundColor: '#E8F0E9',
  },
});
export function Page({ children }: PropsWithChildren) {
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={s.page}
        keyboardShouldPersistTaps="handled"
      >
        {demoMode && (
          <Text style={{ color: colors.muted, fontSize: 12, letterSpacing: 1 }}>
            LOKALE VORSCHAU · BEISPIELDATEN
          </Text>
        )}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
export function Button({
  title,
  onPress,
  disabled,
  secondary = false,
  busy = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  busy?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => ({
        minHeight: 52,
        borderRadius: 15,
        paddingHorizontal: 18,
        paddingVertical: 14,
        backgroundColor: secondary ? '#E6EEE8' : colors.green,
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
        opacity: disabled || busy ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      {busy && <ActivityIndicator color={secondary ? colors.ink : 'white'} />}
      <Text
        style={{
          color: secondary ? colors.ink : 'white',
          fontSize: 16,
          fontWeight: '700',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 7 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8A9B91"
        {...props}
        style={[
          s.input,
          props.multiline && { minHeight: 100, textAlignVertical: 'top' },
          props.style,
        ]}
      />
    </View>
  );
}
export function Badge({ status }: { status: CleanupStatus }) {
  const warning = status === 'hazard_review' || status === 'needs_info';
  return (
    <View style={[s.chip, warning && { backgroundColor: '#FFF0DC' }]}>
      <Text
        style={{
          fontSize: 12,
          fontWeight: '700',
          color: warning ? '#90541E' : colors.green,
        }}
      >
        {statusLabels[status]}
      </Text>
    </View>
  );
}
export function PhotoPicker({
  value,
  onChange,
}: {
  value: ImagePicker.ImagePickerAsset | null;
  onChange: (value: ImagePicker.ImagePickerAsset) => void;
}) {
  const [error, setError] = useState('');
  async function pick(camera: boolean) {
    setError('');
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError(
            'Kein Kamerazugriff. Du kannst ein vorhandenes Foto auswählen.',
          );
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: false,
      };
      const result = camera
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) onChange(result.assets[0]);
    } catch {
      setError(
        'Das Foto konnte nicht geöffnet werden. Bitte erneut versuchen.',
      );
    }
  }
  return (
    <View style={{ gap: 10 }}>
      {value ? (
        <Image
          source={{ uri: value.uri }}
          style={{ height: 190, borderRadius: 18 }}
          accessibilityLabel="Ausgewähltes Nachweisfoto"
        />
      ) : (
        <View
          style={{
            height: 130,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: '#9BB3A4',
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#EAF0EA',
          }}
        >
          <Text style={{ color: colors.green, fontSize: 28 }}>＋</Text>
          <Text style={s.subtitle}>Dein Foto macht den Unterschied</Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button title="Kamera" secondary onPress={() => void pick(true)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Foto wählen"
            secondary
            onPress={() => void pick(false)}
          />
        </View>
      </View>
      {!!error && <Text style={s.error}>{error}</Text>}
      <Text style={{ color: colors.muted, fontSize: 13 }}>
        JPEG, PNG oder WebP · maximal 8 MiB · Fotos bleiben privat
      </Text>
    </View>
  );
}
