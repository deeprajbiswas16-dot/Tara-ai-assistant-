import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bluetooth,
  Calendar,
  Camera,
  Eye,
  EyeOff,
  Flashlight,
  Home,
  MapPin,
  MessageCircle,
  MicOff,
  Moon,
  Music,
  Phone,
  PhoneOff,
  Plane,
  Send,
  Settings,
  StickyNote,
  Sun,
  Volume2,
  Wifi,
  Zap,
} from 'lucide-react';
import { getScreenElementsForApp, PHONE_APPS } from '../data/defaults';
import type { DeviceState, PhoneSettings } from '../types';

interface DevicePanelProps {
  device: DeviceState;
  onUpdateSettings: (patch: Partial<PhoneSettings>) => void;
  onOpenApp: (appName: string) => void;
  onStartCall: (contact: string, phoneNumber?: string) => void;
  onEndCall: () => void;
  onToggleCallMute: () => void;
  onSendWhatsApp: (contact: string, text: string) => void;
  onToggleInspector: () => void;
  onTapElement: (label: string, x: number, y: number) => void;
  onAskTara: (command: string) => void;
}

const APP_ICONS: Record<string, typeof Home> = {
  WhatsApp: MessageCircle,
  Spotify: Music,
  Maps: MapPin,
  Camera,
  Calendar,
  Notes: StickyNote,
  Settings,
};

export function DevicePanel({
  device,
  onUpdateSettings,
  onOpenApp,
  onStartCall,
  onEndCall,
  onToggleCallMute,
  onSendWhatsApp,
  onToggleInspector,
  onTapElement,
  onAskTara,
}: DevicePanelProps) {
  const [waContact, setWaContact] = useState('Rohan');
  const [waText, setWaText] = useState('');
  const [callInput, setCallInput] = useState('Mom');
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!device.activeCall) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - (device.activeCall?.startedAt || Date.now())) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [device.activeCall]);

  const elements = getScreenElementsForApp(device.currentApp);
  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const handleElementTap = (el: (typeof elements)[number]) => {
    onTapElement(el.label, el.bounds.x + el.bounds.w / 2, el.bounds.y + el.bounds.h / 2);
    if (el.label === 'Back') onOpenApp('Home');
    else if (el.label === 'Call Mom') onStartCall('Mom', '+91 98300 41208');
    else if (['WhatsApp', 'Spotify', 'Maps', 'Camera', 'Calendar', 'Settings', 'Notes'].includes(el.label)) {
      onOpenApp(el.label);
    } else if (el.label === 'Wi-Fi') onUpdateSettings({ wifi: !device.settings.wifi });
    else if (el.label === 'Bluetooth') onUpdateSettings({ bluetooth: !device.settings.bluetooth });
    else if (el.label === 'Do Not Disturb') onUpdateSettings({ dnd: !device.settings.dnd });
    else if (el.label === 'Dark Mode') onUpdateSettings({ darkMode: !device.settings.darkMode });
    else if (el.label === 'Flashlight') onUpdateSettings({ flashlight: !device.settings.flashlight });
  };

  const quickToggles: Array<{
    key: keyof PhoneSettings;
    label: string;
    icon: typeof Wifi;
    value: boolean;
  }> = [
    { key: 'wifi', label: 'Wi-Fi', icon: Wifi, value: device.settings.wifi },
    { key: 'bluetooth', label: 'Bluetooth', icon: Bluetooth, value: device.settings.bluetooth },
    { key: 'dnd', label: 'Do Not Disturb', icon: Bell, value: device.settings.dnd },
    { key: 'flashlight', label: 'Flashlight', icon: Flashlight, value: device.settings.flashlight },
    { key: 'airplane', label: 'Airplane Mode', icon: Plane, value: device.settings.airplane },
    { key: 'batterySaver', label: 'Battery Saver', icon: Zap, value: device.settings.batterySaver },
    { key: 'darkMode', label: 'Dark Mode', icon: device.settings.darkMode ? Moon : Sun, value: device.settings.darkMode },
  ];

  return (
    <div className="tara-scroll h-full overflow-y-auto bg-white p-6 md:p-8 dark:bg-[#1A171A]">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1C1917]/8 pb-5 dark:border-white/8">
          <div>
            <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">
              Phone simulator · Interactive screen reader & precision tapping
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F2EE]">
              Device & Screen Control
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleInspector}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                device.showInspector
                  ? 'border-[#BE4C63] bg-[#BE4C63] text-white'
                  : 'border-[#1C1917]/12 text-[#1C1917] hover:border-[#BE4C63] dark:border-white/12 dark:text-[#F5F2EE]'
              }`}
            >
              {device.showInspector ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{device.showInspector ? 'Hide Element Tree' : 'Read Screen Elements'}</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[310px_1fr]">
          {/* LEFT: Interactive Phone Screen Mirror */}
          <div className="flex flex-col items-center">
            <div className="relative h-[540px] w-[280px] overflow-hidden rounded-[36px] border-[6px] border-[#1F1C1B] bg-[#F5F1EC] shadow-lg dark:border-[#302B2C] dark:bg-[#161416]">
              {/* Notch & status line */}
              <div className="flex items-center justify-between px-5 pt-2.5 pb-1.5 text-[11px] font-medium text-[#2A2522] dark:text-[#E5DDD9]">
                <span className="font-mono-num">9:41</span>
                <div className="h-4 w-16 rounded-full bg-[#1F1C1B] dark:bg-black" />
                <span className="font-mono-num">
                  {device.settings.wifi ? 'WiFi' : device.settings.airplane ? 'Air' : '5G'}
                </span>
              </div>

              {/* Active app surface */}
              <div className="relative h-[458px] w-full px-3 pt-2">
                {device.activeCall ? (
                  <div className="flex h-full flex-col items-center justify-between py-12 text-center">
                    <div>
                      <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">Cellular Call</p>
                      <h3 className="mt-1 font-display text-2xl font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                        {device.activeCall.contact}
                      </h3>
                      <p className="mt-1 font-mono-num text-sm text-[#BE4C63]">
                        {formatTime(elapsedSec)}
                      </p>
                    </div>
                    <div className="flex items-center gap-5">
                      <button
                        type="button"
                        onClick={onToggleCallMute}
                        className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                          device.activeCall.muted
                            ? 'border-[#1C1917] bg-[#1C1917] text-white'
                            : 'border-[#1C1917]/15 bg-white text-[#1C1917] dark:border-white/15 dark:bg-[#262226] dark:text-white'
                        }`}
                      >
                        <MicOff className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onEndCall}
                        className="flex h-14 w-14 items-center justify-center rounded-full bg-[#BE4C63] text-white shadow-sm hover:opacity-90"
                      >
                        <PhoneOff className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                ) : device.currentApp === 'WhatsApp' ? (
                  <div className="flex h-full flex-col">
                    <div className="flex items-center gap-2 border-b border-[#1C1917]/8 pb-2 dark:border-white/10">
                      <button type="button" onClick={() => onOpenApp('Home')} className="p-1">
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <span className="text-sm font-semibold">WhatsApp</span>
                    </div>
                    <div className="tara-scroll flex-1 space-y-2 overflow-y-auto py-3">
                      {device.whatsappThreads.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl px-3 py-2 text-xs ${
                            m.sender === 'me'
                              ? 'ml-6 bg-[#BE4C63] text-white'
                              : 'mr-6 bg-white text-[#1C1917] dark:bg-[#252125] dark:text-[#EDE8E4]'
                          }`}
                        >
                          <p className="text-[10px] opacity-75">
                            {m.sender === 'me' ? `To ${m.contact}` : m.contact} · {m.time}
                          </p>
                          <p className="mt-0.5">{m.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : device.currentApp === 'Settings' ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 pb-1">
                      <button type="button" onClick={() => onOpenApp('Home')} className="p-1">
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <span className="text-sm font-semibold">Settings</span>
                    </div>
                    {quickToggles.slice(0, 5).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => onUpdateSettings({ [item.key]: !item.value })}
                        className="flex w-full items-center justify-between rounded-xl bg-white px-3 py-2.5 text-xs dark:bg-[#252125]"
                      >
                        <span className="font-medium">{item.label}</span>
                        <span className={item.value ? 'font-semibold text-[#BE4C63]' : 'text-[#8A7F77]'}>
                          {item.value ? 'On' : 'Off'}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : device.currentApp !== 'Home' ? (
                  <div className="flex h-full flex-col">
                    <div className="flex items-center gap-2 border-b border-[#1C1917]/8 pb-2 dark:border-white/10">
                      <button type="button" onClick={() => onOpenApp('Home')} className="p-1">
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <span className="text-sm font-semibold">{device.currentApp}</span>
                    </div>
                    <div className="flex flex-1 flex-col items-center justify-center p-4 text-center">
                      <p className="font-display text-xl font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                        {device.currentApp}
                      </p>
                      <p className="mt-2 text-xs text-[#6B625B] dark:text-[#A39A96]">
                        {PHONE_APPS.find((a) => a.name === device.currentApp)?.summary || 'App active'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="pt-4">
                    <div className="rounded-2xl bg-white/85 p-3 dark:bg-[#231F23]">
                      <p className="text-[11px] text-[#6B625B] dark:text-[#A39A96]">Tara Screen Mirror</p>
                      <p className="mt-0.5 text-xs font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                        Brightness {device.settings.brightness}% · Media {device.settings.mediaVolume}%
                      </p>
                    </div>
                    <div className="mt-6 grid grid-cols-3 gap-y-5 gap-x-2">
                      {PHONE_APPS.filter((a) => a.id !== 'Home' && a.id !== 'Notes').map((app) => {
                        const Icon = APP_ICONS[app.name] || Home;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => onOpenApp(app.name)}
                            className="flex flex-col items-center gap-1.5"
                          >
                            <div
                              className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-xs transition-transform hover:scale-105"
                              style={{ backgroundColor: app.accent }}
                            >
                              <Icon className="h-5 w-5" />
                            </div>
                            <span className="text-[11px] font-medium text-[#2A2522] dark:text-[#E5DDD9]">
                              {app.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-6 flex gap-2">
                      <button
                        type="button"
                        onClick={() => onStartCall('Mom', '+91 98300 41208')}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1C1917] py-2.5 text-xs font-medium text-white dark:bg-[#BE4C63]"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>Call Mom</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenApp('Notes')}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#1C1917]/12 bg-white py-2.5 text-xs font-medium text-[#1C1917] dark:border-white/12 dark:bg-[#252125] dark:text-white"
                      >
                        <StickyNote className="h-3.5 w-3.5" />
                        <span>Notes</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Accessibility Element Tree Inspector Overlay */}
                {device.showInspector && (
                  <div className="absolute inset-0 z-10 pointer-events-none">
                    {elements.map((el) => (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => handleElementTap(el)}
                        style={{
                          left: `${el.bounds.x}%`,
                          top: `${el.bounds.y}%`,
                          width: `${el.bounds.w}%`,
                          height: `${el.bounds.h}%`,
                        }}
                        className="pointer-events-auto absolute rounded-md border border-dashed border-[#BE4C63] bg-[#BE4C63]/10 transition-colors hover:bg-[#BE4C63]/22"
                        title={`Tap ${el.label} (${el.role})`}
                      >
                        <span className="absolute -top-4 left-0 whitespace-nowrap rounded bg-[#BE4C63] px-1 py-0.5 text-[9px] font-medium text-white">
                          {el.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Precision Tap Ripple */}
                {device.screenTap && (
                  <div
                    key={device.screenTap.id}
                    className="screen-tap-ripple pointer-events-none absolute z-20 h-10 w-10 rounded-full border-2 border-[#BE4C63] bg-[#BE4C63]/25"
                    style={{
                      left: `${device.screenTap.x}%`,
                      top: `${device.screenTap.y}%`,
                    }}
                  />
                )}
              </div>

              {/* Bottom phone gesture bar */}
              <div className="flex items-center justify-around border-t border-[#1C1917]/8 bg-white/80 py-2.5 dark:border-white/10 dark:bg-[#1E1B1E]">
                <button type="button" onClick={() => onOpenApp('Home')} className="text-[11px] font-medium text-[#5C534D] dark:text-[#C5BBB6]">
                  Back
                </button>
                <button type="button" onClick={() => onOpenApp('Home')} className="h-1.5 w-14 rounded-full bg-[#1C1917]/60 dark:bg-white/60" />
                <button
                  type="button"
                  onClick={() => onAskTara(`Read the current ${device.currentApp} screen and tell me what buttons are visible`)}
                  className="text-[11px] font-medium text-[#BE4C63]"
                >
                  Inspect
                </button>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-[#6B625B] dark:text-[#A39A96]">
              {device.lastScreenAction}
            </p>
          </div>

          {/* RIGHT: Calls, WhatsApp, Volume & Settings */}
          <div className="space-y-6">
            {/* Quick Call */}
            <section className="rounded-2xl border border-[#1C1917]/10 bg-[#FAF8F5] p-4 dark:border-white/10 dark:bg-[#221E22]">
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">Cellular Call</h2>
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={callInput}
                  onChange={(e) => setCallInput(e.target.value)}
                  placeholder="Contact name or number"
                  className="min-w-0 flex-1 rounded-xl border border-[#1C1917]/12 bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#BE4C63] focus:outline-none dark:border-white/12 dark:bg-[#1A171A] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => callInput.trim() && onStartCall(callInput.trim())}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap shrink-0 dark:bg-[#BE4C63]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Call</span>
                </button>
              </div>
            </section>

            {/* WhatsApp Quick Message */}
            <section className="rounded-2xl border border-[#1C1917]/10 bg-[#FAF8F5] p-4 dark:border-white/10 dark:bg-[#221E22]">
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">Send WhatsApp</h2>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={waContact}
                  onChange={(e) => setWaContact(e.target.value)}
                  placeholder="Contact"
                  className="sm:w-36 rounded-xl border border-[#1C1917]/12 bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#BE4C63] focus:outline-none dark:border-white/12 dark:bg-[#1A171A] dark:text-white"
                />
                <input
                  type="text"
                  value={waText}
                  onChange={(e) => setWaText(e.target.value)}
                  placeholder="Write message…"
                  className="min-w-0 flex-1 rounded-xl border border-[#1C1917]/12 bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#BE4C63] focus:outline-none dark:border-white/12 dark:bg-[#1A171A] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!waContact.trim() || !waText.trim()) return;
                    onSendWhatsApp(waContact.trim(), waText.trim());
                    setWaText('');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#BE4C63] px-4 py-2 text-xs font-medium text-white hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
              </div>
            </section>

            {/* Volume & Brightness Sliders */}
            <section className="rounded-2xl border border-[#1C1917]/10 bg-[#FAF8F5] p-4 dark:border-white/10 dark:bg-[#221E22]">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                <Volume2 className="h-4 w-4 text-[#BE4C63]" />
                <span>Volume & Display</span>
              </h2>
              <div className="mt-3 space-y-3">
                {(
                  [
                    ['mediaVolume', 'Media Volume'],
                    ['ringVolume', 'Ring Volume'],
                    ['alarmVolume', 'Alarm Volume'],
                    ['brightness', 'Brightness'],
                  ] as Array<[keyof PhoneSettings, string]>
                ).map(([key, label]) => {
                  const val = Number(device.settings[key]);
                  return (
                    <div key={key} className="flex items-center gap-3">
                      <span className="w-28 text-xs text-[#5C534D] dark:text-[#C5BBB6]">{label}</span>
                      <input
                        type="range"
                        min={key === 'brightness' ? 10 : 0}
                        max={100}
                        value={val}
                        onChange={(e) => onUpdateSettings({ [key]: Number(e.target.value) })}
                        className="tara-slider flex-1"
                      />
                      <span className="font-mono-num w-10 text-right text-xs text-[#4A433D] dark:text-[#E5DDD9]">
                        {val}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Phone Quick Settings */}
            <section>
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">Phone Settings</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {quickToggles.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onUpdateSettings({ [item.key]: !item.value })}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        item.value
                          ? 'border-[#BE4C63]/40 bg-[#BE4C63]/10 text-[#BE4C63] dark:bg-[#BE4C63]/20 dark:text-[#F49CAE]'
                          : 'border-[#1C1917]/10 bg-white text-[#5C534D] hover:border-[#1C1917]/25 dark:border-white/10 dark:bg-[#221E22] dark:text-[#B2A7A2]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{item.label}</p>
                        <p className="text-[11px] opacity-80">{item.value ? 'On' : 'Off'}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
