import { CloudRain, CloudSun, Droplets, MoonStar, RefreshCw, Sun, Wind } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CITY_PRESETS, calculatePrayerTimes, getNextPrayer } from '../../core/prayer';
import { fetchWeather } from '../../core/services';
import { useKalaStore } from '../../core/store';

export function WorldView() {
  const weather = useKalaStore((s) => s.weather);
  const setWeather = useKalaStore((s) => s.setWeather);
  const cityId = useKalaStore((s) => s.settings.prayerCityId);
  const updateSettings = useKalaStore((s) => s.updateSettings);
  const [refreshing, setRefreshing] = useState(false);

  const city = useMemo(() => CITY_PRESETS.find((c) => c.id === cityId) ?? CITY_PRESETS[0], [cityId]);
  const now = new Date();
  const schedule = useMemo(() => calculatePrayerTimes(now, city), [city, now.toDateString()]);
  const nextInfo = useMemo(() => getNextPrayer(schedule, now), [schedule, now.getMinutes()]);

  const changeCity = async (id: string) => {
    updateSettings({ prayerCityId: id });
    const target = CITY_PRESETS.find((c) => c.id === id);
    if (!target) return;
    setRefreshing(true);
    const w = await fetchWeather(target);
    setWeather(w);
    setRefreshing(false);
  };

  const WeatherIcon = (() => {
    const code = weather?.skyCode ?? 'clear';
    if (code === 'rain' || code === 'storm') return CloudRain;
    if (code === 'night') return MoonStar;
    if (code === 'clear') return Sun;
    return CloudSun;
  })();

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
      {/* Weather almanac readout */}
      <div className="md:col-span-2 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <select
            value={cityId}
            onChange={(e) => void changeCity(e.target.value)}
            className="kala-well rounded-lg px-2.5 py-1 text-[11.5px] text-[#f4f0fa] outline-none max-w-[175px]"
          >
            {CITY_PRESETS.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#161024]">
                {c.name}, {c.country}
              </option>
            ))}
          </select>
          <button
            onClick={() => void changeCity(cityId)}
            className="p-1.5 rounded-lg hover:bg-[#f4f0fa]/10 text-[#9e94b4] hover:text-[#f4f0fa] cursor-pointer"
            title="Refresh weather"
          >
            <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>

        <div className="my-5 flex items-center gap-3.5">
          <WeatherIcon size={40} style={{ color: 'rgb(var(--accent-rgb))' }} className="shrink-0" />
          <div>
            <div className="text-[44px] font-bold tracking-[-0.04em] leading-none text-[#f4f0fa]">
              {weather ? `${weather.tempC}°` : '--°'}
            </div>
            <div className="text-[12.5px] text-[#cfc4e3] mt-1">{weather?.condition ?? 'Loading weather...'}</div>
          </div>
        </div>

        <div className="flex items-center justify-between font-mono-num text-[10px] text-[#9e94b4] pt-2.5 border-t border-[#f4f0fa]/10">
          <span className="flex items-center gap-1">
            <Droplets size={11} /> {weather?.humidity ?? '--'}%
          </span>
          <span className="flex items-center gap-1">
            <Wind size={11} /> {weather?.windKph ?? '--'} km/h
          </span>
          <span>{weather?.source === 'live' ? 'OPEN-METEO' : 'OFFLINE'}</span>
        </div>
      </div>

      {/* Astronomical Prayer timetable */}
      <div className="md:col-span-3 md:border-l border-[#f4f0fa]/10 md:pl-4 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="kala-rule-label flex items-center gap-1.5">
              <MoonStar size={11} style={{ color: 'rgb(var(--accent-rgb))' }} /> Prayer Schedule
            </div>
            <div className="text-[12px] text-[#9e94b4] mt-1">
              Next: <span className="text-[#f4f0fa] font-semibold">{nextInfo.next.name}</span> in{' '}
              <span className="font-mono-num" style={{ color: 'rgb(var(--accent-rgb))' }}>
                {nextInfo.countdown}
              </span>
            </div>
          </div>
          <span className="font-mono-num text-[9px] px-2 py-0.5 rounded-sm border border-[#f4f0fa]/16 text-[#cbb2ff] uppercase">
            Kemenag RI
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {schedule.map((item) => {
            const isNext = item.name === nextInfo.next.name;
            return (
              <div
                key={item.name}
                className={`rounded-lg px-2.5 py-2.5 border transition ${
                  isNext
                    ? 'border-[rgba(var(--accent-rgb),0.55)] bg-[rgba(var(--accent-rgb),0.12)]'
                    : 'border-[#f4f0fa]/10 bg-[#f4f0fa]/[0.025]'
                }`}
              >
                <div className="font-mono-num text-[9px] uppercase tracking-wider text-[#9e94b4]">
                  {item.name}
                </div>
                <div className="font-mono-num text-[17px] font-semibold text-[#f4f0fa] mt-0.5">
                  {item.timeStr}
                </div>
              </div>
            );
          })}
        </div>

        <div className="font-mono-num text-[9px] text-[#6d6382] uppercase mt-3 pt-2 border-t border-[#f4f0fa]/10">
          OFFLINE · {city.lat.toFixed(2)}, {city.lng.toFixed(2)} · +2M IHTIYAT
        </div>
      </div>
    </div>
  );
}
