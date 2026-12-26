import { useCallback, useEffect, useState } from 'react';

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

interface NavigatorWithDeviceInfo extends Navigator {
  deviceMemory?: number;
  getBattery?: () => Promise<BatteryManagerLike>;
}

interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
}

export interface DeviceTelemetry {
  time: string;
  date: string;
  online: boolean;
  batteryLabel: string;
  batteryCharging: boolean;
  ramLabel: string;
  locationLabel: string;
  refreshLocation: () => void;
}

function getTimezoneCity(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const parts = tz.split('/');
    const city = parts[parts.length - 1]?.replace(/_/g, ' ');
    return city || 'Local';
  } catch {
    return 'Local';
  }
}

export function useDeviceTelemetry(): DeviceTelemetry {
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [batteryLabel, setBatteryLabel] = useState('N/A');
  const [batteryCharging, setBatteryCharging] = useState(false);
  const [ramLabel, setRamLabel] = useState('N/A');
  const [locationLabel, setLocationLabel] = useState(() => getTimezoneCity());

  // Live clock (updates every second)
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Online / Offline listener
  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Real Battery Status API (when supported by browser/Android Chrome)
  useEffect(() => {
    const nav = navigator as NavigatorWithDeviceInfo;
    if (!nav.getBattery) return;
    let bat: BatteryManagerLike | null = null;
    const sync = () => {
      if (!bat) return;
      setBatteryLabel(`${Math.round(bat.level * 100)}%`);
      setBatteryCharging(Boolean(bat.charging));
    };
    nav
      .getBattery()
      .then((b) => {
        bat = b;
        sync();
        b.addEventListener('levelchange', sync);
        b.addEventListener('chargingchange', sync);
      })
      .catch(() => {
        setBatteryLabel('N/A');
      });
    return () => {
      if (bat) {
        bat.removeEventListener('levelchange', sync);
        bat.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  // Real RAM / JS Heap readout (honest — never fabricated!)
  useEffect(() => {
    const updateRam = () => {
      const perf = performance as PerformanceWithMemory;
      const nav = navigator as NavigatorWithDeviceInfo;
      if (perf.memory && perf.memory.usedJSHeapSize > 0) {
        const usedMb = Math.round(perf.memory.usedJSHeapSize / (1024 * 1024));
        if (nav.deviceMemory) {
          setRamLabel(`${usedMb} MB / ${nav.deviceMemory} GB`);
        } else {
          setRamLabel(`${usedMb} MB used`);
        }
      } else if (nav.deviceMemory) {
        setRamLabel(`${nav.deviceMemory} GB dev`);
      } else {
        setRamLabel('N/A');
      }
    };
    updateRam();
    const id = window.setInterval(updateRam, 5000);
    return () => window.clearInterval(id);
  }, []);

  // Real geolocation on demand (keeps timezone city initially with zero blocking prompt)
  const refreshLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocationLabel(getTimezoneCity());
      return;
    }
    setLocationLabel('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(2);
        const lon = pos.coords.longitude.toFixed(2);
        setLocationLabel(`${lat}°, ${lon}°`);
      },
      () => {
        setLocationLabel(getTimezoneCity());
      },
      { timeout: 6000, maximumAge: 60000 }
    );
  }, []);

  return {
    time: now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    date: now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }),
    online,
    batteryLabel,
    batteryCharging,
    ramLabel,
    locationLabel,
    refreshLocation,
  };
}
