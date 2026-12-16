import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '../../components/ui';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: 'white',
          borderTopColor: colors.line,
          height: 76,
          paddingTop: 10,
          paddingBottom: 12,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Entdecken',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="map-outline"
              color={typeof color === 'string' ? color : colors.green}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: 'Mitmachen',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="leaf-outline"
              color={typeof color === 'string' ? color : colors.green}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Dein Impact',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="ribbon-outline"
              color={typeof color === 'string' ? color : colors.green}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
