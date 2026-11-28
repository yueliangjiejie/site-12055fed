// 时间输入解析（供 lib/ziwei.ts 与界面共用，保持零依赖）。
export interface TimeHM {
  hour: number;
  minute: number;
}

export function parseTimeHM(time: string): TimeHM | null {
  const match = /^(\d{1,2}):(\d{1,2})$/.exec(time.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}
