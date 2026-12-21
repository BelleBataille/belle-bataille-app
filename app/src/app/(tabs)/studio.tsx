import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Icon } from '../../components/Icon';
import { Body, Display, Eyebrow } from '../../components/ui';
import { img } from '../../images';
import { colors, fonts } from '../../theme';

const CONTACT = [
  { icon: 'mail', label: 'EMAIL', value: 'jen@bellebataille.com', url: 'mailto:jen@bellebataille.com' },
  { icon: 'instagram', label: 'INSTAGRAM', value: '@bellebataille', url: 'https://instagram.com/bellebataille' },
  { icon: 'globe', label: 'WEB', value: 'bellebataille.com', url: 'https://bellebataille.com' },
] as const;

export default function Studio() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.cream }} contentContainerStyle={{ paddingBottom: 32 }} bounces={false}>
      <View style={{ height: 420, justifyContent: 'flex-end' }}>
        <Image source={img.jenHero} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" accessibilityLabel="Jen on a balcony" />
        <LinearGradient colors={['rgba(21,20,19,0)', 'rgba(21,20,19,.85)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
        <View style={{ padding: 22, gap: 8 }}>
          <Eyebrow color={colors.butter}>THE STUDIO</Eyebrow>
          <Display size={40} color={colors.cream}>Elegance, with no filter.</Display>
        </View>
      </View>

      <View style={{ padding: 20, gap: 20 }}>
        <View style={s.founder}>
          <Image source={img.jenFace} style={s.avatar} contentFit="cover" accessibilityLabel="Jen, founder" />
          <View style={{ flex: 1 }}>
            <Display size={26}>Jen</Display>
            <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: colors.muted }}>Founder & floral artist</Text>
          </View>
        </View>
        <Body>
          A French-Canadian artist and the unapologetic creative force behind Belle Bataille. With a rebellious spirit and absolutely no filter, she turns raw emotion into sculptural floral experiences. Equal parts elegance and chaos, her work challenges convention, provokes conversation, and makes you feel something.
        </Body>

        <View style={{ gap: 10 }}>
          <Eyebrow>CONTACT</Eyebrow>
          {CONTACT.map((c) => (
            <Pressable key={c.label} accessibilityRole="link" onPress={() => Linking.openURL(c.url)} style={s.row}>
              <Icon name={c.icon} size={20} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 1.6, color: colors.muted }}>{c.label}</Text>
                <Text style={{ fontFamily: fonts.medium, fontSize: 15, color: colors.ink }}>{c.value}</Text>
              </View>
              <Icon name="arrow" size={16} color={colors.muted} />
            </Pressable>
          ))}
        </View>
        <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.muted, textAlign: 'center' }}>© 2026 Belle Bataille LLC · Fort Lauderdale, FL</Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  founder: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 72, height: 72, borderRadius: 36 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
});
