import Svg, {
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

// The left cutout and the lower edge share the same curved transition.
const contour =
  'M0 0 H390 V120 H180 C150 120 141 102 138 78 C135 46 122 31 94 31 H0 Z';

export function WatchListHeaderBackground({ height }: { height: number }) {
  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height={height}
      viewBox="0 0 390 120"
      preserveAspectRatio="none"
    >
      <Defs>
        <LinearGradient id="watchBase" x1="0%" y1="0%" x2="100%" y2="60%">
          <Stop offset="0" stopColor="#26234E" />
          <Stop offset="0.55" stopColor="#5347B9" />
          <Stop offset="1" stopColor="#8B5CF6" />
        </LinearGradient>
        <RadialGradient id="watchLight" cx="97%" cy="93%" rx="53%" ry="118%">
          <Stop offset="0" stopColor="#FFB3EF" />
          <Stop offset="0.48" stopColor="#CC88FF" stopOpacity={0.75} />
          <Stop offset="1" stopColor="#B479FF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d={contour} fill="url(#watchBase)" />
      <Path d={contour} fill="url(#watchLight)" />
    </Svg>
  );
}
