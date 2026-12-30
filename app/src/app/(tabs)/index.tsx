import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { Display, Eyebrow } from '../../components/ui';
import { img } from '../../images';
import { colors, fonts } from '../../theme';
import { MINI_PRICE_CENTS, formatUSD } from '../../pricing';

const STEPS = ['Write', 'Choose', 'Address', 'Pay'];

export default function Home() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Hero takes about half the screen so News and Gallery show without scrolling
  const heroH = Math.round(Math.min(520, Math.max(360, height * 0.5)));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.cream }} contentContainerStyle={{ paddingBottom: 24 }} bounces={false}>
      <View style={[s.hero, { height: heroH }]}>
        <Image source={img.heroParadise} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ top: '16%', left: '50%' }} accessibilityLabel="Woman crossing a Miami street holding a Bird of Paradise mini in Belle Bataille wrap" />
        <LinearGradient
          colors={['rgba(21,20,19,.5)', 'rgba(21,20,19,0)', 'rgba(21,20,19,.3)', 'rgba(21,20,19,.78)', 'rgba(21,20,19,.92)']}
          locations={[0, 0.24, 0.42, 0.6, 0.85]}
          style={StyleSheet.absoluteFill}
        />
        <View style={[s.topRow, { top: insets.top + 4 }]}>
          <Image source={img.logoCream} style={{ width: 64, height: 64 }} accessibilityLabel="Belle Bataille" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable accessibilityLabel="Bag" onPress={() => router.navigate('/shop')} style={s.glass}><Icon name="bag" size={20} color={colors.cream} /></Pressable>
            <Pressable accessibilityLabel="Your profile" onPress={() => router.push('/account')} style={s.glass}><Icon name="user" size={20} color={colors.cream} /></Pressable>
          </View>
        </View>
        <View style={s.heroText}>
          <Eyebrow color={colors.butter}>THE MESSAGE · HAND-DELIVERED</Eyebrow>
          <Display size={height < 750 ? 36 : 42} color={colors.cream}>Some things deserve more than a text.</Display>
          <Pressable accessibilityRole="button" onPress={() => router.push('/order')} style={({ pressed }) => [s.cta, { opacity: pressed ? 0.85 : 1 }]}>
            <Text style={s.ctaText}>Send a Message · {formatUSD(MINI_PRICE_CENTS)}</Text>
            <Icon name="arrow" size={18} strokeWidth={1.8} />
          </Pressable>
        </View>
      </View>

      <View style={s.steps}>
        {STEPS.map((label, i) => (
          <View key={label} style={s.step}>
            <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 22, color: colors.ink }}>{i + 1}</Text>
            <Text style={{ fontFamily: fonts.medium, fontSize: 11, color: colors.ink }}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={s.cards}>
        <Pressable accessibilityRole="link" onPress={() => router.push('/news')} style={({ pressed }) => [s.card, s.newsCard, pressed && { opacity: 0.85 }]}>
            <Eyebrow style={{ letterSpacing: 1.8 }}>NEWS</Eyebrow>
            <Display size={24}>The Rose Ward, with Jen</Display>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.ink }}>Latest episode</Text>
              <Icon name="arrow" size={14} strokeWidth={1.8} />
            </View>
        </Pressable>
        <Pressable accessibilityRole="link" accessibilityLabel="Gallery" onPress={() => router.push('/gallery')} style={({ pressed }) => [s.card, s.galleryCard, pressed && { opacity: 0.85 }]}>
            <Image source={img.bwRoses} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ top: '40%', left: '30%' }} />
            <View style={s.pill}><Eyebrow style={{ fontSize: 11, letterSpacing: 1.5 }}>GALLERY</Eyebrow></View>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { justifyContent: 'flex-end' },
  topRow: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  glass: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(253,247,233,.18)', borderWidth: 1, borderColor: 'rgba(253,247,233,.4)', alignItems: 'center', justifyContent: 'center' },
  heroText: { paddingHorizontal: 22, paddingBottom: 20, gap: 12 },
  cta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 12, height: 52, paddingLeft: 26, paddingRight: 22, borderRadius: 26, backgroundColor: colors.butter },
  ctaText: { fontFamily: fonts.semibold, fontSize: 14, letterSpacing: 0.3, color: colors.ink },
  steps: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 12 },
  step: { flex: 1, gap: 2, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  cards: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 14 },
  card: { flex: 1, height: 150, borderRadius: 22 },
  newsCard: { backgroundColor: colors.butter, padding: 16, justifyContent: 'space-between' },
  galleryCard: { overflow: 'hidden', backgroundColor: colors.ink },
  pill: { position: 'absolute', left: 12, bottom: 12, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.cream },
});
