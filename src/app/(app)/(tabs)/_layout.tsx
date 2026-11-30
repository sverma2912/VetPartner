import { Tabs } from 'expo-router/js-tabs';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** Emoji icons are decoration: hidden from screen readers, which read the tab's label instead. */
function tabIcon(emoji: string) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return (
      <Text
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ fontSize: 20, opacity: focused ? 1 : 0.55 }}>
        {emoji}
      </Text>
    );
  };
}

function tab(title: string, emoji: string) {
  return { title, tabBarIcon: tabIcon(emoji), tabBarAccessibilityLabel: title };
}

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: { backgroundColor: theme.background, borderTopColor: theme.border },
        headerStyle: { backgroundColor: theme.background },
        headerTitleStyle: { color: theme.text },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: theme.background },
      }}>
      <Tabs.Screen name="index" options={tab('Home', '🏠')} />
      <Tabs.Screen name="appointments" options={tab('Appointments', '📅')} />
      <Tabs.Screen name="clinics" options={tab('Clinics', '📍')} />
      <Tabs.Screen name="profile" options={tab('Profile', '👤')} />
    </Tabs>
  );
}
