import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './src/theme';
import { MINI_PRICE_CENTS, formatUSD } from './src/pricing';

// Phase 1 placeholder Home so the app opens on a phone in brand colors.
// Phase 2 replaces this with Expo Router screens built from the design canvas.
export default function App() {
  return (
    <View style={styles.screen}>
      <Text style={styles.brand}>Belle Bataille</Text>
      <Text style={styles.headline}>Some things deserve more than a text.</Text>
      <Text style={styles.sub}>A real mini arrangement and a card with your words, delivered today in Fort Lauderdale.</Text>
      <Pressable style={styles.cta} accessibilityRole="button">
        <Text style={styles.ctaText}>Send a Message · {formatUSD(MINI_PRICE_CENTS)}</Text>
      </Pressable>
      <Text style={styles.note}>Preview build — ordering opens in the next phase.</Text>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.butter, padding: 28, justifyContent: 'center' },
  brand: { fontSize: 14, letterSpacing: 3, textTransform: 'uppercase', color: colors.ink, marginBottom: 28 },
  headline: { fontSize: 42, lineHeight: 46, fontStyle: 'italic', color: colors.ink, marginBottom: 16 },
  sub: { fontSize: 16, lineHeight: 23, color: colors.grey, marginBottom: 32 },
  cta: { backgroundColor: colors.ink, borderRadius: 999, paddingVertical: 18, alignItems: 'center' },
  ctaText: { color: colors.cream, fontSize: 16, fontWeight: '600' },
  note: { marginTop: 18, textAlign: 'center', fontSize: 12, color: colors.grey },
});
