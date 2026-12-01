import { DAYS_OF_WEEK, toFrenchWeekdayIndex } from "@/lib/utils";

export const PLANNING_HOURS = [18, 19, 20, 21, 22, 23, 24] as const;

export interface GroupPlanningMemberInput {
  userId: string;
  displayName: string;
  characterName: string;
  weeklyAvailabilities: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    note?: string | null;
  }>;
}

export interface GroupDayMemberAvailability {
  userId: string;
  displayName: string;
  characterName: string;
  startTime: string;
  endTime: string;
  note?: string | null;
}

export interface GroupDayMemberMissing {
  userId: string;
  displayName: string;
  characterName: string;
}

export interface GroupDayScheduleSummary {
  dayOfWeek: number;
  dayLabel: string;
  available: GroupDayMemberAvailability[];
  unavailable: GroupDayMemberMissing[];
  missingSetup: GroupDayMemberMissing[];
  commonStartTime: string | null;
  commonEndTime: string | null;
  commonOverlapMinutes: number;
  suggestedStartTime: string;
  hourlyCounts: Array<{ hour: number; label: string; count: number }>;
  peakHourCount: number;
}

export interface GroupWeeklyPlan {
  totalMembers: number;
  configuredMembersCount: number;
  days: GroupDayScheduleSummary[];
  bestDayOfWeek: number | null;
}

export function parseTimeToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function toMinuteInterval(startTime: string, endTime: string): [number, number] | null {
  const start = parseTimeToMinutes(startTime);
  const rawEnd = parseTimeToMinutes(endTime);
  if (start === null || rawEnd === null || start === rawEnd) return null;
  const end = rawEnd < start ? rawEnd + 1440 : rawEnd;
  return [start, end];
}

export function computeGroupWeeklyPlan(
  rawMembers: GroupPlanningMemberInput[]
): GroupWeeklyPlan {
  const deduped = new Map<
    string,
    {
      userId: string;
      displayName: string;
      characterNames: string[];
      weeklyAvailabilities: GroupPlanningMemberInput["weeklyAvailabilities"];
    }
  >();

  for (const m of rawMembers) {
    const existing = deduped.get(m.userId);
    if (existing) {
      if (!existing.characterNames.includes(m.characterName)) {
        existing.characterNames.push(m.characterName);
      }
    } else {
      deduped.set(m.userId, {
        userId: m.userId,
        displayName: m.displayName,
        characterNames: [m.characterName],
        weeklyAvailabilities: m.weeklyAvailabilities,
      });
    }
  }

  const members = Array.from(deduped.values()).map((m) => ({
    userId: m.userId,
    displayName: m.displayName,
    characterName: m.characterNames.join(" / "),
    weeklyAvailabilities: m.weeklyAvailabilities,
  }));

  const configuredMembersCount = members.filter(
    (m) => m.weeklyAvailabilities.length > 0
  ).length;

  const days: GroupDayScheduleSummary[] = DAYS_OF_WEEK.map((dayLabel, dayOfWeek) => {
    const available: GroupDayMemberAvailability[] = [];
    const unavailable: GroupDayMemberMissing[] = [];
    const missingSetup: GroupDayMemberMissing[] = [];
    const intervals: Array<[number, number]> = [];

    for (const member of members) {
      if (member.weeklyAvailabilities.length === 0) {
        missingSetup.push({
          userId: member.userId,
          displayName: member.displayName,
          characterName: member.characterName,
        });
        continue;
      }

      const slot = member.weeklyAvailabilities.find((a) => a.dayOfWeek === dayOfWeek);
      if (!slot) {
        unavailable.push({
          userId: member.userId,
          displayName: member.displayName,
          characterName: member.characterName,
        });
        continue;
      }

      available.push({
        userId: member.userId,
        displayName: member.displayName,
        characterName: member.characterName,
        startTime: slot.startTime,
        endTime: slot.endTime,
        note: slot.note,
      });

      const interval = toMinuteInterval(slot.startTime, slot.endTime);
      if (interval) intervals.push(interval);
    }

    let commonStartTime: string | null = null;
    let commonEndTime: string | null = null;
    let commonOverlapMinutes = 0;

    if (intervals.length > 0 && intervals.length === available.length) {
      const maxStart = Math.max(...intervals.map(([s]) => s));
      const minEnd = Math.min(...intervals.map(([, e]) => e));
      if (minEnd > maxStart) {
        commonStartTime = formatMinutesToHHMM(maxStart);
        commonEndTime = formatMinutesToHHMM(minEnd);
        commonOverlapMinutes = minEnd - maxStart;
      }
    }

    const hourlyCounts = PLANNING_HOURS.map((hour) => {
      const hourStart = hour * 60;
      const hourEnd = (hour + 1) * 60;
      const count = intervals.filter(
        ([s, e]) => Math.min(e, hourEnd) - Math.max(s, hourStart) >= 30
      ).length;
      return {
        hour,
        label: `${String(hour % 24).padStart(2, "0")}h`,
        count,
      };
    });

    const peakHour = hourlyCounts.reduce<{
      hour: number;
      label: string;
      count: number;
    } | null>((best, curr) => {
      if (!best || curr.count > best.count) return curr;
      return best;
    }, null);

    const suggestedStartTime =
      commonStartTime ??
      (peakHour && peakHour.count > 0
        ? formatMinutesToHHMM(peakHour.hour * 60)
        : available[0]?.startTime ?? "21:00");

    return {
      dayOfWeek,
      dayLabel,
      available,
      unavailable,
      missingSetup,
      commonStartTime,
      commonEndTime,
      commonOverlapMinutes,
      suggestedStartTime,
      hourlyCounts,
      peakHourCount: peakHour?.count ?? 0,
    };
  });

  const bestDay = days
    .filter((d) => d.available.length > 0)
    .sort((a, b) => {
      if (b.available.length !== a.available.length) {
        return b.available.length - a.available.length;
      }
      if (b.commonOverlapMinutes !== a.commonOverlapMinutes) {
        return b.commonOverlapMinutes - a.commonOverlapMinutes;
      }
      return b.peakHourCount - a.peakHourCount;
    })[0];

  return {
    totalMembers: members.length,
    configuredMembersCount,
    days,
    bestDayOfWeek: bestDay ? bestDay.dayOfWeek : null,
  };
}

export function buildNextWeekdayDateTimeLocal(
  dayOfWeek: number,
  startTime = "21:00",
  now = new Date()
): string {
  const safeTime = parseTimeToMinutes(startTime) !== null ? startTime : "21:00";
  const [hoursStr, minsStr] = safeTime.split(":");
  const hours = Number(hoursStr);
  const mins = Number(minsStr);

  const currentWeekday = toFrenchWeekdayIndex(now);
  let deltaDays = (dayOfWeek - currentWeekday + 7) % 7;

  const target = new Date(now);
  target.setDate(now.getDate() + deltaDays);
  target.setHours(hours, mins, 0, 0);

  if (deltaDays === 0 && target.getTime() <= now.getTime()) {
    deltaDays = 7;
    target.setDate(now.getDate() + deltaDays);
  }

  const pad = (n: number) => String(n).padStart(2, "0");
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(hours)}:${pad(mins)}`;
}
