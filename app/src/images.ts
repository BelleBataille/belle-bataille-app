// All brand photography bundled with the app (from the approved design canvas).
export const img = {
  logoCream: require('../assets/img/logo-cream.png'),
  logoInk: require('../assets/img/logo-ink.png'),
  heroParadise: require('../assets/img/life-paradise.jpg'),
  lifeRoses: require('../assets/img/life-roses.jpg'),
  roses: require('../assets/img/sq-roses.jpg'),
  orchids: require('../assets/img/sq-orchids.jpg'),
  calla: require('../assets/img/sq-calla.jpg'),
  paradise: require('../assets/img/sq-paradise.jpg'),
  bwRoses: require('../assets/img/bw-roses.jpg'),
  lilies: require('../assets/img/hero-lilies.jpg'),
  balcony: require('../assets/img/balcony.jpg'),
  wrapGold: require('../assets/img/wrap-gold.jpg'),
  wrapParadise: require('../assets/img/wrap-paradise.jpg'),
  orchidBox: require('../assets/img/orchid-box.jpg'),
  jenHero: require('../assets/img/jen-hero2.jpg'),
  jenFace: require('../assets/img/jen-face3.jpg'),
  comfortSet: require('../assets/img/set.jpg'),
  hoodie: require('../assets/img/hoodie.jpg'),
  pants: require('../assets/img/pants.jpg'),
};

export const flowers = [
  { id: 'roses', name: 'Roses', note: 'Red garden roses', image: img.roses },
  { id: 'orchids', name: 'Orchids', note: 'White orchids', image: img.orchids },
  { id: 'lily', name: 'Calla Lily', note: 'Yellow calla lilies', image: img.calla },
  { id: 'paradise', name: 'Bird of Paradise', note: 'Orange + blue, tropical', image: img.paradise },
] as const;
