import { ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Body, Display, Eyebrow, ScreenHeader } from '../components/ui';
import { img } from '../images';
import { colors } from '../theme';

// Phase 5 moves these into the database so the studio can post news from the dashboard.
const ITEMS = [
  { tag: 'NOW DELIVERING', title: 'Fort Lauderdale, same day.', body: 'Order by 5 pm for delivery today in 33301, 33304 and 33316. Closed Mondays.', image: img.wrapGold },
  { tag: 'SHOP', title: 'The Comfort Line is here.', body: 'Butter-yellow hoodie and pants, $75 each. Sizes S, M, L.', image: img.comfortSet },
];

export default function News() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <ScreenHeader title="News" />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}>
        <View style={[s.card, { backgroundColor: colors.butter, borderColor: colors.butter, padding: 18, gap: 8 }]}>
          <Eyebrow>PODCAST</Eyebrow>
          <Display size={32}>The Rose Ward, with Jen</Display>
          <Body style={{ color: colors.ink }}>Flowers, feelings and zero filter. New episodes soon.</Body>
        </View>
        {ITEMS.map((n) => (
          <View key={n.title} style={s.card}>
            <Image source={n.image} style={{ width: '100%', height: 180 }} contentFit="cover" />
            <View style={{ padding: 16, gap: 6 }}>
              <Eyebrow>{n.tag}</Eyebrow>
              <Display size={26}>{n.title}</Display>
              <Body>{n.body}</Body>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 22, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', backgroundColor: colors.white },
});
