import { useState } from 'react';
import {
  Coffee,
  Fan,
  Lamp,
  Lightbulb,
  Lock,
  Power,
  Speaker,
  Sun,
  Thermometer,
  Unlock,
  Wind,
} from 'lucide-react';
import { MAYA_SCENE_PRESETS } from '../data/defaults';
import type { MayaDevice, MayaScene } from '../types';

interface MayaHomePanelProps {
  devices: MayaDevice[];
  activeScene: MayaScene | 'default';
  onApplyScene: (scene: MayaScene) => void;
  onUpdateDevice: (id: string, patch: Partial<MayaDevice>) => void;
  onAskTara: (command: string) => void;
}

const COLOR_TEMPS: Array<{ id: NonNullable<MayaDevice['colorTemp']>; label: string; swatch: string }> = [
  { id: 'warm', label: 'Warm', swatch: '#F5C487' },
  { id: 'neutral', label: 'Day', swatch: '#F1EDE6' },
  { id: 'cool', label: 'Cool', swatch: '#BBD6F5' },
  { id: 'rose', label: 'Rose', swatch: '#E89AB0' },
];

export function MayaHomePanel({
  devices,
  activeScene,
  onApplyScene,
  onUpdateDevice,
  onAskTara,
}: MayaHomePanelProps) {
  const [roomFilter, setRoomFilter] = useState<string>('All');
  const rooms = ['All', ...Array.from(new Set(devices.map((d) => d.room)))];
  const visible = roomFilter === 'All' ? devices : devices.filter((d) => d.room === roomFilter);
  const activeCount = devices.filter((d) => d.power).length;

  const getIcon = (device: MayaDevice) => {
    if (device.id === 'living-light') return Lightbulb;
    if (device.id === 'bedroom-lamp') return Lamp;
    if (device.id === 'ac-main' || device.id === 'geyser') return Thermometer;
    if (device.id === 'ceiling-fan') return Fan;
    if (device.id === 'air-purifier') return Wind;
    if (device.id === 'smart-lock') return device.mode === 'Unlocked' ? Unlock : Lock;
    if (device.id === 'speaker-main') return Speaker;
    if (device.id === 'coffee-maker') return Coffee;
    return Sun;
  };

  return (
    <div className="tara-scroll h-full overflow-y-auto bg-white p-6 md:p-8 dark:bg-[#1A171A]">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1C1917]/8 pb-5 dark:border-white/8">
          <div>
            <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">
              Connected home · {activeCount} of {devices.length} active
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F2EE]">
              Maya Home
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onAskTara('Set Maya Home to Movie night mode and lock the main door')}
            className="rounded-lg border border-[#1C1917]/12 px-4 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#BE4C63] hover:text-[#BE4C63] whitespace-nowrap shrink-0 dark:border-white/12 dark:text-[#F5F2EE]"
          >
            Ask Tara to set movie night
          </button>
        </div>

        {/* Scene presets (also updates 3D studio lighting!) */}
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">Scenes</h2>
          <p className="mt-0.5 text-xs text-[#6B625B] dark:text-[#A39A96]">
            Switching a scene updates Maya Home devices and Tara’s live 3D studio lighting.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {MAYA_SCENE_PRESETS.map((scene) => {
              const selected = activeScene === scene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onApplyScene(scene.id)}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-[#BE4C63] bg-[#BE4C63]/8 dark:bg-[#BE4C63]/16'
                      : 'border-[#1C1917]/10 bg-[#FAF8F5] hover:border-[#1C1917]/25 dark:border-white/10 dark:bg-[#221E22] dark:hover:border-white/25'
                  }`}
                >
                  <span
                    className={`text-sm font-semibold ${
                      selected ? 'text-[#BE4C63] dark:text-[#F49CAE]' : 'text-[#1C1917] dark:text-[#F5F2EE]'
                    }`}
                  >
                    {scene.name}
                  </span>
                  <span className="mt-1 text-[11px] leading-snug text-[#6B625B] dark:text-[#A39A96]">
                    {scene.description}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Room filter */}
        <div className="mt-7 flex flex-wrap items-center gap-1 border-b border-[#1C1917]/8 pb-3 dark:border-white/8">
          {rooms.map((room) => (
            <button
              key={room}
              type="button"
              onClick={() => setRoomFilter(room)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                roomFilter === room
                  ? 'bg-[#1C1917] text-white dark:bg-[#F5F2EE] dark:text-[#141214]'
                  : 'text-[#6B625B] hover:bg-[#1C1917]/5 dark:text-[#B2A7A2] dark:hover:bg-white/8'
              }`}
            >
              {room}
            </button>
          ))}
        </div>

        {/* Device Grid */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {visible.map((device) => {
            const Icon = getIcon(device);
            const isLock = device.id === 'smart-lock';
            const min = device.id === 'ac-main' ? 16 : device.id === 'geyser' ? 30 : device.id === 'ceiling-fan' ? 1 : 0;
            const max = device.id === 'ac-main' ? 30 : device.id === 'geyser' ? 60 : device.id === 'ceiling-fan' ? 5 : 100;

            return (
              <div
                key={device.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  device.power
                    ? 'border-[#1C1917]/12 bg-[#FAF8F5] dark:border-white/14 dark:bg-[#231F23]'
                    : 'border-[#1C1917]/7 bg-white dark:border-white/7 dark:bg-[#1A171A]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        device.power
                          ? 'bg-[#BE4C63]/14 text-[#BE4C63] dark:bg-[#BE4C63]/22 dark:text-[#F49CAE]'
                          : 'bg-[#1C1917]/6 text-[#7A7069] dark:bg-white/8 dark:text-[#8E847F]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EE]">
                        {device.name}
                      </h3>
                      <p className="text-xs text-[#6B625B] dark:text-[#A39A96]">
                        {device.room} ·{' '}
                        {isLock
                          ? device.mode || 'Locked'
                          : device.power
                            ? device.value !== undefined
                              ? `${device.value}${device.unit || ''}`
                              : device.mode || 'On'
                            : 'Off'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isLock) {
                        const nextMode = device.mode === 'Unlocked' ? 'Locked' : 'Unlocked';
                        onUpdateDevice(device.id, { power: true, mode: nextMode });
                      } else {
                        onUpdateDevice(device.id, { power: !device.power });
                      }
                    }}
                    title={isLock ? 'Toggle lock' : 'Toggle power'}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      isLock
                        ? device.mode === 'Unlocked'
                          ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'border-[#1C1917]/15 bg-[#1C1917] text-white dark:bg-[#F5F2EE] dark:text-[#141214]'
                        : device.power
                          ? 'border-[#BE4C63] bg-[#BE4C63] text-white'
                          : 'border-[#1C1917]/15 bg-transparent text-[#6B625B] hover:border-[#1C1917]/35 dark:border-white/15 dark:text-[#A39A96]'
                    }`}
                  >
                    {isLock ? (
                      device.mode === 'Unlocked' ? (
                        <Unlock className="h-4 w-4" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )
                    ) : (
                      <Power className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {/* Slider control when numeric */}
                {device.value !== undefined && (
                  <div className="mt-4 flex items-center gap-3">
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={device.value}
                      onChange={(e) =>
                        onUpdateDevice(device.id, {
                          power: Number(e.target.value) > 0 || device.id === 'ac-main' ? true : false,
                          value: Number(e.target.value),
                        })
                      }
                      className="tara-slider flex-1"
                    />
                    <span className="font-mono-num w-12 text-right text-xs text-[#4A433D] dark:text-[#D5CBC6]">
                      {device.value}
                      {device.unit}
                    </span>
                  </div>
                )}

                {/* Color temperature swatches for lights */}
                {device.category === 'light' && device.power && (
                  <div className="mt-3 flex items-center gap-1.5">
                    {COLOR_TEMPS.map((ct) => (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => onUpdateDevice(device.id, { colorTemp: ct.id })}
                        className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                          device.colorTemp === ct.id
                            ? 'bg-[#1C1917]/10 text-[#1C1917] dark:bg-white/14 dark:text-white'
                            : 'text-[#6B625B] hover:bg-[#1C1917]/5 dark:text-[#A39A96]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: ct.swatch }}
                        />
                        {ct.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
