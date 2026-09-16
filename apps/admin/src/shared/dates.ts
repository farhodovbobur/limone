import dayjs from 'dayjs';

export const WIRE_DATE = 'YYYY-MM-DD';
export const DISPLAY_DATE = 'DD.MM.YYYY';

export const wireToday = (): string => dayjs().format(WIRE_DATE);

export function showDate(wire: string): string {
  return dayjs(wire).format(DISPLAY_DATE);
}
