import { Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';
import { Icon } from './Icon';

export function Display({ children, size = 34, color = colors.ink, style }: { children: React.ReactNode; size?: number; color?: string; style?: TextStyle }) {
  return <Text style={[{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.05, color }, style]}>{children}</Text>;
}

export function Eyebrow({ children, color = colors.ink, style }: { children: React.ReactNode; color?: string; style?: TextStyle }) {
  return <Text style={[{ fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 2.2, color }, style]}>{children}</Text>;
}

export function Body({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[{ fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.grey }, style]}>{children}</Text>;
}

export function Button({ label, onPress, dark = true, disabled, style }: { label: string; onPress?: () => void; dark?: boolean; disabled?: boolean; style?: ViewStyle }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: dark ? colors.ink : colors.butter, opacity: disabled ? 0.35 : pressed ? 0.85 : 1 }, style]}
    >
      <Text style={[s.btnText, { color: dark ? colors.cream : colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** Top bar for pushed screens (Gallery, News, Order…) */
export function ScreenHeader({ title, dark }: { title: string; dark?: boolean }) {
  const insets = useSafeAreaInsets();
  const fg = dark ? colors.cream : colors.ink;
  return (
    <View style={[s.header, { paddingTop: insets.top + 6 }]}>
      <Pressable accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={[s.round, { borderColor: dark ? 'rgba(253,247,233,.3)' : colors.line }]}>
        <Icon name="back" color={fg} />
      </Pressable>
      <Display size={26} color={fg}>{title}</Display>
      <View style={{ width: 44 }} />
    </View>
  );
}

const s = StyleSheet.create({
  btn: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  btnText: { fontFamily: fonts.semibold, fontSize: 15, letterSpacing: 0.3 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 10 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
