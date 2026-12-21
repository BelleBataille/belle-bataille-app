import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Body, Display, Eyebrow } from '../../components/ui';
import { img } from '../../images';
import { colors, fonts } from '../../theme';

// Phase 6 replaces this with the live feed and chat (Supabase Realtime).
export default function Social() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.cream }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
      <Display size={40}>Social</Display>
      <View style={s.rules}>
        <Eyebrow>HOUSE RULES</Eyebrow>
        <Body style={{ color: colors.ink }}>Be bold, not cruel. No selling, no spam, no one's private info. Posting and chat open after your first Message.</Body>
      </View>
      <View style={s.post}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
          <Image source={img.logoInk} style={{ width: 36, height: 36 }} />
          <View>
            <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>Belle Bataille</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }}>Studio · today</Text>
          </View>
        </View>
        <Image source={img.lifeRoses} style={{ width: '100%', aspectRatio: 4 / 5 }} contentFit="cover" />
        <Body style={{ padding: 14, color: colors.ink }}>Red garden roses, arranged this morning. Who's getting one?</Body>
      </View>
      <Body style={{ fontSize: 12, textAlign: 'center' }}>Preview — the live feed and chat open in a later phase.</Body>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  rules: { gap: 6, padding: 16, borderRadius: 18, backgroundColor: colors.butter },
  post: { borderRadius: 22, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', backgroundColor: colors.white },
});
