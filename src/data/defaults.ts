import type {
  ChatMessage,
  DeviceState,
  MayaDevice,
  MayaScene,
  PhoneApp,
  ScreenElement,
} from '../types';

export const INITIAL_MAYA_DEVICES: MayaDevice[] = [
  {
    id: 'living-light',
    name: 'Living Room Light',
    room: 'Living Room',
    category: 'light',
    power: true,
    value: 82,
    unit: '%',
    colorTemp: 'warm',
  },
  {
    id: 'bedroom-lamp',
    name: 'Bedside Ambient Lamp',
    room: 'Bedroom',
    category: 'light',
    power: true,
    value: 45,
    unit: '%',
    colorTemp: 'rose',
  },
  {
    id: 'ac-main',
    name: 'Split Air Conditioner',
    room: 'Living Room',
    category: 'climate',
    power: true,
    value: 23,
    unit: '°C',
    mode: 'Cool',
  },
  {
    id: 'ceiling-fan',
    name: 'Ceiling Fan',
    room: 'Bedroom',
    category: 'climate',
    power: true,
    value: 3,
    unit: 'spd',
  },
  {
    id: 'air-purifier',
    name: 'Air Purifier',
    room: 'Living Room',
    category: 'climate',
    power: true,
    value: 68,
    unit: '%',
    mode: 'Auto',
  },
  {
    id: 'smart-curtains',
    name: 'Smart Curtains',
    room: 'Living Room',
    category: 'appliance',
    power: true,
    value: 60,
    unit: '%',
  },
  {
    id: 'speaker-main',
    name: 'Maya Home Speaker',
    room: 'Living Room',
    category: 'media',
    power: false,
    value: 48,
    unit: '%',
    mode: 'Ambient Lo-Fi',
  },
  {
    id: 'smart-lock',
    name: 'Main Door Smart Lock',
    room: 'Entryway',
    category: 'security',
    power: true,
    mode: 'Locked',
  },
  {
    id: 'coffee-maker',
    name: 'Espresso Maker',
    room: 'Kitchen',
    category: 'appliance',
    power: false,
    mode: 'Standby',
  },
  {
    id: 'geyser',
    name: 'Smart Geyser',
    room: 'Bathroom',
    category: 'appliance',
    power: false,
    value: 42,
    unit: '°C',
  },
];

export const MAYA_SCENE_PRESETS: Array<{
  id: MayaScene;
  name: string;
  description: string;
  patch: Record<string, Partial<MayaDevice>>;
}> = [
  {
    id: 'morning',
    name: 'Morning',
    description: 'Bright daylight, open curtains, coffee ready',
    patch: {
      'living-light': { power: true, value: 95, colorTemp: 'neutral' },
      'bedroom-lamp': { power: false, value: 0 },
      'smart-curtains': { power: true, value: 100 },
      'coffee-maker': { power: true, mode: 'Brewing' },
      'ac-main': { power: false },
    },
  },
  {
    id: 'focus',
    name: 'Focus',
    description: 'Crisp lighting, cool air, quiet room',
    patch: {
      'living-light': { power: true, value: 100, colorTemp: 'cool' },
      'ac-main': { power: true, value: 22, mode: 'Cool' },
      'speaker-main': { power: false },
      'air-purifier': { power: true, value: 80, mode: 'Quiet' },
    },
  },
  {
    id: 'romantic',
    name: 'Warm Glow',
    description: 'Soft rose lamp, dimmed lights, soft lo-fi',
    patch: {
      'living-light': { power: true, value: 38, colorTemp: 'rose' },
      'bedroom-lamp': { power: true, value: 65, colorTemp: 'rose' },
      'smart-curtains': { power: true, value: 10 },
      'speaker-main': { power: true, value: 42, mode: 'Acoustic Soft' },
    },
  },
  {
    id: 'movie',
    name: 'Movie',
    description: 'Dimmed warm room, closed curtains, AC 21°C',
    patch: {
      'living-light': { power: true, value: 18, colorTemp: 'warm' },
      'bedroom-lamp': { power: false },
      'smart-curtains': { power: true, value: 0 },
      'ac-main': { power: true, value: 21, mode: 'Cinema' },
      'speaker-main': { power: true, value: 72, mode: 'Surround' },
    },
  },
  {
    id: 'night',
    name: 'Sleep',
    description: 'Lights off, doors locked, gentle fan',
    patch: {
      'living-light': { power: false, value: 0 },
      'bedroom-lamp': { power: true, value: 12, colorTemp: 'warm' },
      'smart-curtains': { power: true, value: 0 },
      'smart-lock': { power: true, mode: 'Locked' },
      'ceiling-fan': { power: true, value: 2 },
      'speaker-main': { power: false },
      'coffee-maker': { power: false, mode: 'Standby' },
    },
  },
];

export const PHONE_APPS: PhoneApp[] = [
  { id: 'Home', name: 'Home', category: 'System', accent: '#BE4C63', summary: 'App launcher and widgets' },
  { id: 'WhatsApp', name: 'WhatsApp', category: 'Messaging', accent: '#1F8A56', summary: 'Chats & quick messages' },
  { id: 'Spotify', name: 'Spotify', category: 'Music', accent: '#1E7B45', summary: 'Late night acoustic playlist' },
  { id: 'Maps', name: 'Maps', category: 'Navigation', accent: '#2563EB', summary: 'Home to studio route · 18 min' },
  { id: 'Camera', name: 'Camera', category: 'Media', accent: '#44403C', summary: 'Portrait mode ready' },
  { id: 'Calendar', name: 'Calendar', category: 'Schedule', accent: '#B45309', summary: '2 reminders scheduled today' },
  { id: 'Notes', name: 'Notes', category: 'Productivity', accent: '#CA8A04', summary: 'Maya Home setup checklist' },
  { id: 'Settings', name: 'Settings', category: 'System', accent: '#57534E', summary: 'Connectivity, sound & display' },
];

export const INITIAL_DEVICE_STATE: DeviceState = {
  currentApp: 'Home',
  activeCall: null,
  whatsappThreads: [
    {
      id: 'wa1',
      contact: 'Rohan',
      text: 'Bhai evening coffee plan confirmed hai?',
      sender: 'them',
      time: '4:12 PM',
    },
    {
      id: 'wa2',
      contact: 'Mom',
      text: 'Khana time pe kha lena beta.',
      sender: 'them',
      time: '1:45 PM',
    },
  ],
  settings: {
    wifi: true,
    bluetooth: true,
    dnd: false,
    flashlight: false,
    airplane: false,
    batterySaver: false,
    darkMode: true,
    brightness: 78,
    mediaVolume: 64,
    ringVolume: 72,
    alarmVolume: 85,
  },
  lastScreenAction: 'Screen ready for inspection',
  screenTap: null,
  screenScrollOffset: 0,
  showInspector: false,
};

export function getScreenElementsForApp(appName: string): ScreenElement[] {
  if (appName === 'WhatsApp') {
    return [
      { id: 'wa-back', label: 'Back', role: 'button', bounds: { x: 4, y: 8, w: 18, h: 7 }, hint: 'Return to Home' },
      { id: 'wa-rohan', label: 'Rohan Chat', role: 'list_item', bounds: { x: 6, y: 20, w: 88, h: 12 }, hint: 'Open Rohan thread' },
      { id: 'wa-mom', label: 'Mom Chat', role: 'list_item', bounds: { x: 6, y: 34, w: 88, h: 12 }, hint: 'Open Mom thread' },
      { id: 'wa-input', label: 'Message Box', role: 'input', bounds: { x: 6, y: 84, w: 66, h: 9 }, hint: 'Compose message' },
      { id: 'wa-send', label: 'Send', role: 'button', bounds: { x: 75, y: 84, w: 19, h: 9 }, hint: 'Send WhatsApp message' },
    ];
  }
  if (appName === 'Spotify') {
    return [
      { id: 'sp-back', label: 'Back', role: 'button', bounds: { x: 4, y: 8, w: 18, h: 7 }, hint: 'Return to Home' },
      { id: 'sp-prev', label: 'Previous', role: 'button', bounds: { x: 16, y: 66, w: 18, h: 9 }, hint: 'Previous track' },
      { id: 'sp-play', label: 'Play / Pause', role: 'button', bounds: { x: 40, y: 64, w: 20, h: 12 }, hint: 'Toggle playback' },
      { id: 'sp-next', label: 'Next', role: 'button', bounds: { x: 66, y: 66, w: 18, h: 9 }, hint: 'Skip track' },
    ];
  }
  if (appName === 'Settings') {
    return [
      { id: 'st-back', label: 'Back', role: 'button', bounds: { x: 4, y: 8, w: 18, h: 7 }, hint: 'Return to Home' },
      { id: 'st-wifi', label: 'Wi-Fi', role: 'switch', bounds: { x: 6, y: 21, w: 88, h: 10 }, hint: 'Toggle Wi-Fi' },
      { id: 'st-bt', label: 'Bluetooth', role: 'switch', bounds: { x: 6, y: 33, w: 88, h: 10 }, hint: 'Toggle Bluetooth' },
      { id: 'st-dnd', label: 'Do Not Disturb', role: 'switch', bounds: { x: 6, y: 45, w: 88, h: 10 }, hint: 'Toggle DND' },
      { id: 'st-dark', label: 'Dark Mode', role: 'switch', bounds: { x: 6, y: 57, w: 88, h: 10 }, hint: 'Toggle theme' },
      { id: 'st-flash', label: 'Flashlight', role: 'switch', bounds: { x: 6, y: 69, w: 88, h: 10 }, hint: 'Toggle torch' },
    ];
  }
  return [
    { id: 'home-wa', label: 'WhatsApp', role: 'icon', bounds: { x: 8, y: 26, w: 24, h: 14 }, hint: 'Open WhatsApp' },
    { id: 'home-sp', label: 'Spotify', role: 'icon', bounds: { x: 38, y: 26, w: 24, h: 14 }, hint: 'Open Spotify' },
    { id: 'home-maps', label: 'Maps', role: 'icon', bounds: { x: 68, y: 26, w: 24, h: 14 }, hint: 'Open Maps' },
    { id: 'home-cam', label: 'Camera', role: 'icon', bounds: { x: 8, y: 44, w: 24, h: 14 }, hint: 'Open Camera' },
    { id: 'home-cal', label: 'Calendar', role: 'icon', bounds: { x: 38, y: 44, w: 24, h: 14 }, hint: 'Open Calendar' },
    { id: 'home-set', label: 'Settings', role: 'icon', bounds: { x: 68, y: 44, w: 24, h: 14 }, hint: 'Open Settings' },
    { id: 'home-call', label: 'Call Mom', role: 'button', bounds: { x: 8, y: 66, w: 40, h: 10 }, hint: 'Place cellular call' },
    { id: 'home-notes', label: 'Notes', role: 'icon', bounds: { x: 52, y: 66, w: 40, h: 10 }, hint: 'Open Notes' },
  ];
}

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome-tara',
    role: 'tara',
    text: 'Hey Deepraj! Main aa gayi, Tara. Kaise ho aaj? Chaaho toh Maya Home lights set kar doon, phone pe kisi ko call/WhatsApp bhej doon, live weather/stocks check karoon, ya kuch naya build karein saath mein.',
    timestamp: 'Just now',
    expression: 'happy',
  },
];

export const STARTER_PROMPTS = [
  'Set Maya Home to Warm Glow mode',
  'Check live weather in Kolkata',
  'NIFTY 50 ka live price batao',
  'Send WhatsApp to Rohan: On my way',
  'Open Settings and tap Wi-Fi',
];
