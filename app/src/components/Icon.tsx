import Svg, { Circle, Path } from 'react-native-svg';

type Name = 'home' | 'social' | 'pen' | 'bag' | 'studio' | 'user' | 'arrow' | 'back' | 'mail' | 'instagram' | 'globe';

const paths: Record<Name, React.ReactNode> = {
  home: <Path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  social: <Path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12z" />,
  pen: (<><Path d="M4 20l4-1 11-11-3-3L5 16z" /><Path d="M14 7l3 3" /></>),
  bag: (<><Path d="M5 8h14l-1 12H6z" /><Path d="M9 8V6a3 3 0 0 1 6 0v2" /></>),
  studio: (<><Circle cx="12" cy="8" r="3.5" /><Path d="M12 11.5V21M12 17c-2.5 0-4.5-1.5-5-4M12 15c2.2 0 4-1.2 4.5-3.5" /></>),
  user: (<><Circle cx="12" cy="8" r="4" /><Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>),
  arrow: <Path d="M5 12h14M13 6l6 6-6 6" />,
  back: <Path d="M15 5l-7 7 7 7" />,
  mail: (<><Path d="M3 6h18v12H3z" /><Path d="M3 7l9 6 9-6" /></>),
  instagram: (<><Path d="M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" /><Circle cx="12" cy="12" r="3.5" /><Circle cx="17" cy="7" r="0.6" /></>),
  globe: (<><Circle cx="12" cy="12" r="9" /><Path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></>),
};

export function Icon({ name, size = 22, color = '#151413', strokeWidth = 1.6 }: { name: Name; size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </Svg>
  );
}
