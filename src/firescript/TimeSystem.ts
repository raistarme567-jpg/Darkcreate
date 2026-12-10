export type TimeExpressionResult = {
  ok: boolean;
  value: string | number;
  error?: string;
};

function getTimeZoneParts(
  date: Date,
  timeZone: string
): { hour: number; minute: number; second: number; formatted: string } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minStr = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const secStr = parts.find((p) => p.type === 'second')?.value ?? '00';

  const hour = Number(hourStr) % 24;
  const minute = Number(minStr);
  const second = Number(secStr);

  const displayFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return {
    hour,
    minute,
    second,
    formatted: displayFormatter.format(date),
  };
}

export function evaluateTimeExpression(rawPath: string): TimeExpressionResult {
  const lower = rawPath.toLowerCase();
  const now = new Date();

  switch (lower) {
    case 'time.now':
      return { ok: true, value: now.getTime() };
    case 'time.localstring':
      return { ok: true, value: now.toLocaleTimeString() };
    case 'time.second':
      return { ok: true, value: now.getSeconds() };
    case 'time.minute':
      return { ok: true, value: now.getMinutes() };
    case 'time.hour':
      return { ok: true, value: now.getHours() };
    case 'time.india': {
      const ist = getTimeZoneParts(now, 'Asia/Kolkata');
      return { ok: true, value: `${ist.formatted} IST` };
    }
    case 'time.india.second':
      return { ok: true, value: getTimeZoneParts(now, 'Asia/Kolkata').second };
    case 'time.india.minute':
      return { ok: true, value: getTimeZoneParts(now, 'Asia/Kolkata').minute };
    case 'time.india.hour':
      return { ok: true, value: getTimeZoneParts(now, 'Asia/Kolkata').hour };
    case 'time.us': {
      const est = getTimeZoneParts(now, 'America/New_York');
      return { ok: true, value: `${est.formatted} EST` };
    }
    case 'time.us.second':
      return { ok: true, value: getTimeZoneParts(now, 'America/New_York').second };
    case 'time.us.minute':
      return { ok: true, value: getTimeZoneParts(now, 'America/New_York').minute };
    case 'time.us.hour':
      return { ok: true, value: getTimeZoneParts(now, 'America/New_York').hour };
    default:
      return {
        ok: false,
        value: '',
        error: `Unsupported time expression "${rawPath}".`,
      };
  }
}
