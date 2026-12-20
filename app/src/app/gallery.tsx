import { ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { ScreenHeader } from '../components/ui';
import { img } from '../images';
import { colors } from '../theme';

const LEFT = [img.heroParadise, img.lilies, img.wrapGold, img.orchidBox];
const RIGHT = [img.lifeRoses, img.bwRoses, img.balcony, img.wrapParadise];
const H = [260, 190, 230, 200];

export default function Gallery() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }}>
      <ScreenHeader title="Gallery" dark />
      <ScrollView contentContainerStyle={{ flexDirection: 'row', gap: 8, padding: 8, paddingBottom: 40 }}>
        {[LEFT, RIGHT].map((col, c) => (
          <View key={c} style={{ flex: 1, gap: 8 }}>
            {col.map((src, i) => (
              <Image key={i} source={src} style={{ width: '100%', height: H[(i + c) % 4], borderRadius: 14 }} contentFit="cover" />
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
