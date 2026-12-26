import type { AnimeCharacterId, GlowColorMode } from '../types';

export interface AnimeCharacterDef {
  id: AnimeCharacterId;
  name: string;
  tagline: string;
  imageUrl: string;
  accentHex: string;
  accentRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  lidFallback: string;
  face: {
    leftEye: { x: number; y: number; rx: number; ry: number };
    rightEye: { x: number; y: number; rx: number; ry: number };
    leftCheek: { x: number; y: number };
    rightCheek: { x: number; y: number };
    mouth: { x: number; y: number; rx: number; ry: number };
    jawRegion: { x: number; y: number; w: number; h: number };
    skinSample: [number, number];
    footY: number;
    thinkingAnchor: [number, number];
  };
}

export const ANIME_CHARACTERS: AnimeCharacterDef[] = [
  {
    id: 'classic',
    name: 'TARA Classic',
    tagline: 'Formal Dress',
    imageUrl: '/src/assets/images/tara_classic_cutout_1798252365678.jpg',
    accentHex: '#F45B7A',
    accentRgb: [244, 91, 122],
    secondaryRgb: [255, 224, 232],
    lidFallback: '#FBE5DC',
    face: {
      leftEye: { x: 0.468, y: 0.145, rx: 0.023, ry: 0.015 },
      rightEye: { x: 0.526, y: 0.145, rx: 0.023, ry: 0.015 },
      leftCheek: { x: 0.460, y: 0.172 },
      rightCheek: { x: 0.534, y: 0.172 },
      mouth: { x: 0.497, y: 0.187, rx: 0.021, ry: 0.0085 },
      jawRegion: { x: 0.466, y: 0.188, w: 0.062, h: 0.030 },
      skinSample: [0.495, 0.132],
      footY: 0.955,
      thinkingAnchor: [0.61, 0.105],
    },
  },
  {
    id: 'sakura',
    name: 'Sakura',
    tagline: 'Rose Cardigan',
    imageUrl: '/src/assets/images/tara_sakura_cutout_1798252364956.jpg',
    accentHex: '#FF85A6',
    accentRgb: [255, 133, 166],
    secondaryRgb: [255, 232, 240],
    lidFallback: '#FCE5DC',
    face: {
      leftEye: { x: 0.469, y: 0.156, rx: 0.022, ry: 0.015 },
      rightEye: { x: 0.526, y: 0.156, rx: 0.022, ry: 0.015 },
      leftCheek: { x: 0.460, y: 0.181 },
      rightCheek: { x: 0.535, y: 0.181 },
      mouth: { x: 0.498, y: 0.194, rx: 0.020, ry: 0.008 },
      jawRegion: { x: 0.468, y: 0.195, w: 0.060, h: 0.028 },
      skinSample: [0.498, 0.140],
      footY: 0.952,
      thinkingAnchor: [0.61, 0.11],
    },
  },
  {
    id: 'nova',
    name: 'Nova',
    tagline: 'Cyber Silver',
    imageUrl: '/src/assets/images/tara_nova_cutout_1798252364571.jpg',
    accentHex: '#38BDF8',
    accentRgb: [56, 189, 248],
    secondaryRgb: [215, 244, 255],
    lidFallback: '#FAE4DC',
    face: {
      leftEye: { x: 0.469, y: 0.152, rx: 0.022, ry: 0.014 },
      rightEye: { x: 0.527, y: 0.152, rx: 0.022, ry: 0.014 },
      leftCheek: { x: 0.460, y: 0.178 },
      rightCheek: { x: 0.536, y: 0.178 },
      mouth: { x: 0.498, y: 0.192, rx: 0.021, ry: 0.0085 },
      jawRegion: { x: 0.468, y: 0.193, w: 0.060, h: 0.028 },
      skinSample: [0.498, 0.136],
      footY: 0.956,
      thinkingAnchor: [0.61, 0.105],
    },
  },
  {
    id: 'meera',
    name: 'Meera',
    tagline: 'Crimson Kurti',
    imageUrl: '/src/assets/images/tara_meera_cutout_1798252363060.jpg',
    accentHex: '#F59E0B',
    accentRgb: [245, 158, 11],
    secondaryRgb: [255, 232, 184],
    lidFallback: '#ECC0A2',
    face: {
      leftEye: { x: 0.468, y: 0.155, rx: 0.022, ry: 0.014 },
      rightEye: { x: 0.530, y: 0.155, rx: 0.022, ry: 0.014 },
      leftCheek: { x: 0.459, y: 0.181 },
      rightCheek: { x: 0.538, y: 0.181 },
      mouth: { x: 0.499, y: 0.196, rx: 0.022, ry: 0.0085 },
      jawRegion: { x: 0.469, y: 0.197, w: 0.060, h: 0.028 },
      skinSample: [0.499, 0.138],
      footY: 0.955,
      thinkingAnchor: [0.61, 0.108],
    },
  },
  {
    id: 'luna',
    name: 'Luna',
    tagline: 'Velvet Violet',
    imageUrl: '/src/assets/images/tara_luna_cutout_1798252366641.jpg',
    accentHex: '#A78BFA',
    accentRgb: [167, 139, 250],
    secondaryRgb: [235, 226, 255],
    lidFallback: '#FDE8E2',
    face: {
      leftEye: { x: 0.468, y: 0.144, rx: 0.022, ry: 0.015 },
      rightEye: { x: 0.526, y: 0.144, rx: 0.022, ry: 0.015 },
      leftCheek: { x: 0.459, y: 0.169 },
      rightCheek: { x: 0.535, y: 0.169 },
      mouth: { x: 0.497, y: 0.184, rx: 0.020, ry: 0.008 },
      jawRegion: { x: 0.467, y: 0.185, w: 0.060, h: 0.028 },
      skinSample: [0.497, 0.128],
      footY: 0.952,
      thinkingAnchor: [0.61, 0.098],
    },
  },
];

export function getAnimeCharacter(id: AnimeCharacterId): AnimeCharacterDef {
  return ANIME_CHARACTERS.find((c) => c.id === id) ?? ANIME_CHARACTERS[0];
}

export const GLOW_COLOR_OPTIONS: Array<{
  id: GlowColorMode;
  label: string;
  swatch: string;
  rgb?: [number, number, number];
  secondaryRgb?: [number, number, number];
}> = [
  { id: 'auto', label: 'Match Girl', swatch: 'linear-gradient(135deg,#F45B7A,#38BDF8,#A78BFA)' },
  { id: 'rose', label: 'Rose', swatch: '#F45B7A', rgb: [244, 91, 122], secondaryRgb: [255, 224, 232] },
  { id: 'cyan', label: 'Cyan', swatch: '#38BDF8', rgb: [56, 189, 248], secondaryRgb: [215, 244, 255] },
  { id: 'gold', label: 'Gold', swatch: '#F59E0B', rgb: [245, 158, 11], secondaryRgb: [255, 236, 188] },
  { id: 'violet', label: 'Violet', swatch: '#A78BFA', rgb: [167, 139, 250], secondaryRgb: [237, 229, 255] },
  { id: 'white', label: 'White', swatch: '#F5F5F7', rgb: [240, 244, 255], secondaryRgb: [255, 255, 255] },
];

export function resolveGlowPalette(
  mode: GlowColorMode,
  character: AnimeCharacterDef
): { primary: [number, number, number]; secondary: [number, number, number] } {
  if (mode === 'auto') {
    return { primary: character.accentRgb, secondary: character.secondaryRgb };
  }
  const found = GLOW_COLOR_OPTIONS.find((o) => o.id === mode);
  if (found?.rgb && found?.secondaryRgb) {
    return { primary: found.rgb, secondary: found.secondaryRgb };
  }
  return { primary: character.accentRgb, secondary: character.secondaryRgb };
}
