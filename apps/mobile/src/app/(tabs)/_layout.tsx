import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapIcon from 'react-native-heroicons/outline/MapIcon';
import MapFilled from 'react-native-heroicons/solid/MapIcon';
import UsersIcon from 'react-native-heroicons/outline/UsersIcon';
import UsersFilled from 'react-native-heroicons/solid/UsersIcon';
import TrophyIcon from 'react-native-heroicons/outline/TrophyIcon';
import TrophyFilled from 'react-native-heroicons/solid/TrophyIcon';
import { colors, type } from '../../components/identity';

const tabs = [
  { name: 'index', title: 'Entdecken', active: MapFilled, inactive: MapIcon },
  {
    name: 'activity',
    title: 'Mitmachen',
    active: UsersFilled,
    inactive: UsersIcon,
  },
  {
    name: 'profile',
    title: 'Dein Impact',
    active: TrophyFilled,
    inactive: TrophyIcon,
  },
];

export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: 'white',
          borderTopColor: colors.line,
          height: 66 + bottom,
          paddingTop: 6,
          paddingBottom: 8 + bottom,
          elevation: 0,
        },
        tabBarLabelStyle: { fontFamily: type.bold, fontSize: 12 },
      }}
    >
      {tabs.map(({ name, title, active, inactive }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ focused }) => {
              const Icon = focused ? active : inactive;
              return (
                <Icon
                  size={25}
                  color={focused ? colors.orange : colors.muted}
                />
              );
            },
          }}
        />
      ))}
    </Tabs>
  );
}
