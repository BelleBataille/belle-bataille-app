import { Tabs, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Icon } from '../../components/Icon';
import { colors, fonts } from '../../theme';

const TABS = [
  { route: 'index', label: 'HOME', icon: 'home' },
  { route: 'social', label: 'SOCIAL', icon: 'social' },
  { route: 'shop', label: 'SHOP', icon: 'bag' },
  { route: 'studio', label: 'STUDIO', icon: 'studio' },
] as const;

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const active = state.routes[state.index]?.name;
  const item = (t: (typeof TABS)[number]) => {
    const on = active === t.route;
    return (
      <Pressable key={t.route} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { const r = state.routes.find((x) => x.name === t.route); if (r) navigateToTab(r.key); }} style={s.tab}>
        <Icon name={t.icon} size={24} color={on ? colors.ink : colors.muted} />
        <Text style={[s.label, { color: on ? colors.ink : colors.muted, fontFamily: on ? fonts.semibold : fonts.medium }]}>{t.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {item(TABS[0])}
      {item(TABS[1])}
      <Pressable accessibilityRole="button" accessibilityLabel="Send a Message" onPress={() => router.push('/order')} style={s.fab}>
        <Icon name="pen" size={24} color={colors.butter} strokeWidth={1.7} />
      </Pressable>
      {item(TABS[2])}
      {item(TABS[3])}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="social" />
      <Tabs.Screen name="shop" />
      <Tabs.Screen name="studio" />
    </Tabs>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start', paddingTop: 8, paddingHorizontal: 10, backgroundColor: colors.cream, borderTopWidth: 1, borderTopColor: colors.line },
  tab: { width: 64, minHeight: 48, alignItems: 'center', gap: 4 },
  label: { fontSize: 10, letterSpacing: 0.8 },
  fab: { width: 58, height: 58, marginTop: -26, borderRadius: 29, backgroundColor: colors.ink, borderWidth: 4, borderColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
});
