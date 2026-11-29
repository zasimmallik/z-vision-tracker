import React, { useEffect, useState } from 'react';
import { GlobeIcon } from './Icons';

interface WorldClockZone {
  id: string;
  title: string;
  region: string;
  timeZone: string;
}

const WORLD_CLOCK_ZONES: WorldClockZone[] = [
  { id: 'ny', title: 'New York', region: 'US', timeZone: 'America/New_York' },
  { id: 'ca', title: 'California', region: 'US', timeZone: 'America/Los_Angeles' },
  { id: 'lon', title: 'London', region: 'UK', timeZone: 'Europe/London' },
  { id: 'tor', title: 'Toronto', region: 'Canada', timeZone: 'America/Toronto' },
  { id: 'ber', title: 'Berlin', region: 'Germany', timeZone: 'Europe/Berlin' },
  { id: 'ams', title: 'Amsterdam', region: 'Netherlands', timeZone: 'Europe/Amsterdam' },
  { id: 'zrh', title: 'Zurich', region: 'Switzerland', timeZone: 'Europe/Zurich' },
  { id: 'syd', title: 'Sydney', region: 'Australia', timeZone: 'Australia/Sydney' },
  { id: 'dub', title: 'Dublin', region: 'Ireland', timeZone: 'Europe/Dublin' },
  { id: 'dxb', title: 'Dubai', region: 'UAE', timeZone: 'Asia/Dubai' },
  { id: 'par', title: 'Paris', region: 'France', timeZone: 'Europe/Paris' },
  { id: 'sin', title: 'Singapore', region: 'Singapore', timeZone: 'Asia/Singapore' },
  { id: 'ruh', title: 'Riyadh', region: 'Saudi Arabia', timeZone: 'Asia/Riyadh' },
  { id: 'doh', title: 'Doha', region: 'Qatar', timeZone: 'Asia/Qatar' },
  { id: 'ist', title: 'Istanbul', region: 'Turkey', timeZone: 'Europe/Istanbul' },
];

const USE_24H_STORAGE_KEY = 'zvision:worldClocks:use24h';

interface ZonedClockInfo {
  timeText: string;
  period: string;
  dateLabel: string;
  offsetLabel: string;
  tzShort: string;
  isBusinessHours: boolean;
}

const getZonedWallTimestamp = (date: Date, timeZone?: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  return Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour) % 24,
    Number(map.minute)
  );
};

const formatOffsetLabel = (diffMinutes: number): string => {
  if (diffMinutes === 0) return 'Local';
  const sign = diffMinutes > 0 ? '+' : '-';
  const absMins = Math.abs(diffMinutes);
  const hours = absMins / 60;
  if (Number.isInteger(hours)) {
    return `${sign}${hours}h`;
  }
  const wholeHours = Math.floor(absMins / 60);
  const remMins = absMins % 60;
  return `${sign}${wholeHours}h${remMins}m`;
};

const getClockInfo = (
  date: Date,
  timeZone: string,
  use24h: boolean,
  localWallMs: number
): ZonedClockInfo => {
  const displayParts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: !use24h,
    timeZoneName: 'short',
  }).formatToParts(date);

  let hour = '00';
  let minute = '00';
  let period = '';
  let weekday = '';
  let month = '';
  let day = '';
  let tzShort = '';

  for (const part of displayParts) {
    switch (part.type) {
      case 'hour':
        hour = part.value;
        break;
      case 'minute':
        minute = part.value;
        break;
      case 'dayPeriod':
        period = part.value.toUpperCase();
        break;
      case 'weekday':
        weekday = part.value;
        break;
      case 'month':
        month = part.value;
        break;
      case 'day':
        day = part.value;
        break;
      case 'timeZoneName':
        tzShort = part.value;
        break;
    }
  }

  const h24Parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hour24Str = h24Parts.find((p) => p.type === 'hour')?.value ?? '0';
  const hour24 = Number(hour24Str) % 24;

  const isWeekday = weekday !== 'Sat' && weekday !== 'Sun';
  const isBusinessHours = isWeekday && hour24 >= 9 && hour24 < 18;

  const targetWallMs = getZonedWallTimestamp(date, timeZone);
  const diffMinutes = Math.round((targetWallMs - localWallMs) / 60000);
  const offsetLabel = formatOffsetLabel(diffMinutes);

  const cleanTz = tzShort && !/^GMT[+-]/.test(tzShort) ? tzShort : '';

  return {
    timeText: `${hour}:${minute}`,
    period,
    dateLabel: `${weekday}, ${month} ${day}`,
    offsetLabel,
    tzShort: cleanTz,
    isBusinessHours,
  };
};

interface WorldClocksCardProps {
  currentDate?: Date;
}

const WorldClocksCard: React.FC<WorldClocksCardProps> = ({ currentDate: initialDate }) => {
  const [date, setDate] = useState<Date>(() => initialDate || new Date());
  const [use24h, setUse24h] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(USE_24H_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (initialDate) {
      setDate(initialDate);
      return;
    }
    const timer = setInterval(() => {
      setDate(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, [initialDate]);

  const toggleFormat = () => {
    setUse24h((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(USE_24H_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const localWallMs = getZonedWallTimestamp(date);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="section-heading">
          <GlobeIcon />
          <span>World clocks</span>
        </h2>

        <button
          type="button"
          onClick={toggleFormat}
          aria-pressed={use24h}
          aria-label={`Switch to ${use24h ? '12-hour' : '24-hour'} format`}
          className="h-7 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-raised)] hover:border-[var(--border-strong)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          {use24h ? '24h' : '12h'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {WORLD_CLOCK_ZONES.map((zone) => {
          const info = getClockInfo(date, zone.timeZone, use24h, localWallMs);
          return (
            <div
              key={zone.id}
              data-world-clock={zone.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-2.5 flex flex-col gap-1 min-w-0"
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                  {zone.title}
                </span>
                <span className="inline-flex items-center gap-1 shrink-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      info.isBusinessHours
                        ? 'bg-[var(--semantic-positive)]'
                        : 'bg-[var(--border-strong)]'
                    }`}
                    title={
                      info.isBusinessHours
                        ? 'Business hours (Mon–Fri, 9am–6pm)'
                        : 'Outside business hours'
                    }
                  />
                  <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[68px]">
                    {zone.region}
                  </span>
                </span>
              </div>

              <div className="font-mono tabular-nums text-[15px] sm:text-base font-medium text-[var(--text-primary)] leading-tight whitespace-nowrap">
                <span>{info.timeText}</span>
                {!use24h && info.period && (
                  <span className="text-[11px] font-normal text-[var(--text-secondary)] ml-1">
                    {info.period}
                  </span>
                )}
              </div>

              <div className="text-[11px] text-[var(--text-secondary)] truncate">
                {info.dateLabel}
              </div>

              <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                <span>{info.offsetLabel}</span>
                {info.tzShort && (
                  <>
                    <span className="mx-1">·</span>
                    <span>{info.tzShort}</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(WorldClocksCard);
