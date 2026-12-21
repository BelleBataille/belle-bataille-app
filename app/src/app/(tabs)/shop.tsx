import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Body, Button, Display, Eyebrow } from '../../components/ui';
import { img } from '../../images';
import { colors, fonts } from '../../theme';

type Filter = 'All' | 'Comfort Line' | 'Élixir';
const SIZES = ['S', 'M', 'L'] as const;

function Product({ name, image }: { name: string; image: number }) {
  const [size, setSize] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  return (
    <View style={s.product}>
      <Image source={image} style={s.productImg} contentFit="cover" accessibilityLabel={name} />
      <View style={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={s.pName}>{name}</Text>
          <Text style={s.pName}>$75</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {SIZES.map((sz) => (
            <Pressable key={sz} onPress={() => { setSize(sz); setAdded(false); }} accessibilityRole="radio" accessibilityState={{ selected: size === sz }}
              style={[s.size, size === sz && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
              <Text style={{ fontFamily: fonts.semibold, color: size === sz ? colors.cream : colors.ink }}>{sz}</Text>
            </Pressable>
          ))}
        </View>
        <Button label={added ? `Added · size ${size}` : size ? 'Add to bag' : 'Pick a size'} disabled={!size} onPress={() => setAdded(true)} style={{ height: 46 }} />
      </View>
    </View>
  );
}

export default function Shop() {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<Filter>('All');
  const [notified, setNotified] = useState(false);
  const show = (f: Filter) => filter === 'All' || filter === f;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.cream }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
      <Display size={40}>Shop</Display>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['All', 'Comfort Line', 'Élixir'] as Filter[]).map((f) => (
          <Pressable key={f} onPress={() => setFilter(f)} style={[s.chip, filter === f && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: filter === f ? colors.cream : colors.ink }}>{f}</Text>
          </Pressable>
        ))}
      </View>

      {show('Comfort Line') && (
        <>
          <View style={s.banner}>
            <Image source={img.comfortSet} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Comfort Line hoodie and pants" />
            <View style={s.bannerTag}><Eyebrow>THE COMFORT LINE</Eyebrow></View>
          </View>
          <Product name="Comfort Line Hoodie" image={img.hoodie} />
          <Product name="Comfort Line Pants" image={img.pants} />
        </>
      )}

      {show('Élixir') && (
        <View style={[s.product, { padding: 18, gap: 10, backgroundColor: colors.butter, borderColor: colors.butter }]}>
          <Eyebrow>COMING SOON</Eyebrow>
          <Display size={30}>Flower Élixir</Display>
          <Body>Jen's flower élixir is on its way. Get a note the day it drops.</Body>
          <Button label={notified ? "You're on the list" : 'Notify me'} disabled={notified} onPress={() => setNotified(true)} />
        </View>
      )}
      <Body style={{ fontSize: 12, textAlign: 'center' }}>Preview — checkout opens in a later phase.</Body>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  chip: { paddingHorizontal: 14, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  banner: { height: 220, borderRadius: 22, overflow: 'hidden', justifyContent: 'flex-end' },
  bannerTag: { margin: 12, alignSelf: 'flex-start', backgroundColor: colors.cream, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 16 },
  product: { borderRadius: 22, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', backgroundColor: colors.white },
  productImg: { width: '100%', aspectRatio: 1 },
  pName: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  size: { width: 44, height: 40, borderRadius: 12, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
});
