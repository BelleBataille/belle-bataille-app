import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite';
import { StripeProvider } from '@stripe/stripe-react-native';
import { colors } from '../theme';
import { STRIPE_PUBLISHABLE_KEY } from '../lib/checkout';
import { AuthProvider } from '../lib/auth';

export default function RootLayout() {
  const [loaded] = useFonts({
    InstrumentSerif_400Regular_Italic,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpecialElite_400Regular,
  });

  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.butter }} />;

  return (
    <SafeAreaProvider>
      <AuthProvider>
      <StripeProvider publishableKey={STRIPE_PUBLISHABLE_KEY} urlScheme="bellebataille">
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="order" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="gallery" />
        <Stack.Screen name="news" />
        <Stack.Screen name="account" />
      </Stack>
      </StripeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
