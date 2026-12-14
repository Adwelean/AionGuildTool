"use client";

import { SignupStatus } from "@/generated/prisma/enums";
import { cn, SIGNUP_STATUS_COLORS, SIGNUP_STATUS_LABELS } from "@/lib/utils";

export interface PlacedSignupSummary {
  status: SignupStatus;
  characterId: string | null;
  comment?: string | null;
  character: {
    id: string;
    name: string;
  } | null;
}

export function PlacedSlotSignupBadge({
  signup,
  placedCharacterId,
}: {
  signup: PlacedSignupSummary | null | undefined;
  placedCharacterId: string;
}) {
  if (!signup) {
    return (
      <span
        className="inline-flex items-center rounded border border-slate-300/80 bg-slate-200/60 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400"
        title="Aucune réponse enregistrée pour ce raid"
      >
        En attente
      </span>
    );
  }

  const isDifferentCharacter = Boolean(
    signup.status !== SignupStatus.UNAVAILABLE &&
      signup.character &&
      signup.character.id !== placedCharacterId
  );

  const label = isDifferentCharacter
    ? `${SIGNUP_STATUS_LABELS[signup.status]} · ${signup.character!.name}`
    : SIGNUP_STATUS_LABELS[signup.status];

  const baseTitle = isDifferentCharacter
    ? `Inscrit (${SIGNUP_STATUS_LABELS[signup.status]}) avec ${signup.character!.name}`
    : `Statut d'inscription : ${SIGNUP_STATUS_LABELS[signup.status]}`;
  const title = signup.comment ? `${baseTitle} — ${signup.comment}` : baseTitle;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium",
        SIGNUP_STATUS_COLORS[signup.status]
      )}
      title={title}
    >
      {label}
    </span>
  );
}

export function PoolCharacterSignupBadge({
  signupStatus,
  alternateSignup,
  matchesWeeklyAvailability,
  comment,
}: {
  signupStatus: SignupStatus | null;
  alternateSignup: { status: SignupStatus; characterName: string } | null;
  matchesWeeklyAvailability: boolean;
  comment?: string | null;
}) {
  if (signupStatus) {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium",
          SIGNUP_STATUS_COLORS[signupStatus]
        )}
        title={comment ?? undefined}
      >
        {SIGNUP_STATUS_LABELS[signupStatus]}
      </span>
    );
  }

  if (alternateSignup) {
    return (
      <span
        className="inline-flex items-center rounded border border-slate-300/80 bg-slate-200/60 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400"
        title={`Ce joueur est inscrit pour ce raid avec ${alternateSignup.characterName}`}
      >
        {alternateSignup.characterName} : {SIGNUP_STATUS_LABELS[alternateSignup.status]}
      </span>
    );
  }

  if (matchesWeeklyAvailability) {
    return (
      <span className="inline-flex items-center rounded border border-sky-500/35 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-800 dark:border-sky-500/30 dark:text-sky-300">
        Dispo type
      </span>
    );
  }

  return null;
}
