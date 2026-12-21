import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Body, Button, Display, Eyebrow, ScreenHeader } from '../components/ui';
import { flowers } from '../images';
import { colors, fonts } from '../theme';

// Placeholder: the full 4-step order flow (write → choose → delivery → pay) is the next build.
export default function Order() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <ScreenHeader title="Send a Message" />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}>
        <View style={s.card}>
          <Text style={s.typed}>Tell your sister I said happy birthday. And that she still owes me $20.</Text>
          <Text style={[s.typed, { fontSize: 13, textAlign: 'right' }]}>— Sam</Text>
        </View>
        <Eyebrow>THE FOUR MINIS</Eyebrow>
        <View style={s.grid}>
          {flowers.map((f) => (
            <View key={f.id} style={s.flower}>
              <Image source={f.image} style={{ width: '100%', aspectRatio: 1 }} contentFit="cover" accessibilityLabel={f.name} />
              <View style={{ padding: 10 }}>
                <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>{f.name}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.muted }}>{f.note}</Text>
              </View>
            </View>
          ))}
        </View>
        <Display size={26}>Ordering opens in the next build.</Display>
        <Body>Write your card, pick a flower, add the address and pay with Apple Pay — test mode first, so no real money moves.</Body>
        <Button label="Back to Home" onPress={() => router.back()} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 4, padding: 22, gap: 12, aspectRatio: 4 / 3, justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  typed: { fontFamily: fonts.card, fontSize: 17, lineHeight: 25, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  flower: { width: '47%', flexGrow: 1, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
});
