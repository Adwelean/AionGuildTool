"use client";

import { CombatRole } from "@/generated/prisma/enums";
import { ExternalLink, Loader2, Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ARMORY_REGIONS, type ArmorySearchResult } from "@/lib/armory";

export interface ImportedArmoryCharacter {
  name: string;
  avatarUrl: string | null;
  region: string;
  level: number | null;
  classNameEn: string | null;
  matchedClassId: string | null;
  suggestedRole: CombatRole | null;
  serverName: string | null;
  gearScore: number | null;
  combatScore: number | null;
  armoryUrl: string;
}

interface ArmoryLookupProps {
  onSelect: (character: ImportedArmoryCharacter) => void;
  compact?: boolean;
}

export function ArmoryLookup({ onSelect, compact = false }: ArmoryLookupProps) {
  const [region, setRegion] = useState("eu");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [loadingProfileId, setLoadingProfileId] = useState<string | null>(null);
  const [results, setResults] = useState<ArmorySearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importedSummary, setImportedSummary] = useState<{
    text: string;
    name: string;
    avatarUrl: string | null;
    url: string;
  } | null>(null);

  async function handleSearch() {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError("Saisissez au moins 2 caractères pour rechercher.");
      return;
    }

    setSearching(true);
    setError(null);
    setHasSearched(false);
    try {
      const params = new URLSearchParams({ q: trimmed, region });
      const res = await fetch(`/api/armory/search?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Erreur de recherche Armory");
        setResults([]);
        return;
      }
      setResults(json.characters ?? []);
      setHasSearched(true);
    } catch {
      setError("Erreur réseau lors de la recherche Armory.");
    } finally {
      setSearching(false);
    }
  }

  async function handlePickCharacter(item: ArmorySearchResult) {
    setLoadingProfileId(item.characterId);
    setError(null);
    try {
      const params = new URLSearchParams({
        characterId: item.characterId,
        serverId: String(item.serverId),
        source: item.source || "global",
        region: item.region || region,
        ...(item.profileImage ? { profileImage: item.profileImage } : {}),
      });
      const res = await fetch(`/api/armory/character?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.profile) {
        setError(json.error ?? "Impossible de charger ce personnage");
        return;
      }

      const profile = json.profile as ImportedArmoryCharacter;
      const imported: ImportedArmoryCharacter = {
        ...profile,
        name: profile.name || item.name,
        region: profile.region || item.region || region,
        avatarUrl: profile.avatarUrl ?? item.profileImage ?? null,
        level: profile.level ?? item.level,
        serverName: profile.serverName ?? item.serverName,
      };

      onSelect(imported);
      setResults([]);
      setHasSearched(false);
      setImportedSummary({
        text: `Importé : ${imported.name}${imported.classNameEn ? ` · ${imported.classNameEn}` : ""}${imported.level ? ` · Niv. ${imported.level}` : ""}${imported.combatScore ? ` · CP ${new Intl.NumberFormat("fr-FR").format(imported.combatScore)}` : ""}`,
        name: imported.name,
        avatarUrl: imported.avatarUrl,
        url: imported.armoryUrl,
      });
    } catch {
      setError("Erreur réseau lors du chargement de la fiche.");
    } finally {
      setLoadingProfileId(null);
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
          <Sparkles className="h-3.5 w-3.5 text-amber-500 dark:text-amber-300" />
          Importer depuis AION2 Armory (optionnel)
        </div>
        {!compact && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Ou remplissez manuellement ci-dessous
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="h-8 text-xs sm:w-32"
          aria-label="Région AION 2"
        >
          {ARMORY_REGIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <Input
            placeholder="Rechercher un perso sur AION2 Armory..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearch();
              }
            }}
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={searching}
          onClick={handleSearch}
        >
          {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          Chercher
        </Button>
      </div>

      {error && (
        <div className="text-xs text-rose-700 dark:text-rose-300">{error}</div>
      )}

      {importedSummary && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-900 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <UserAvatar
              name={importedSummary.name}
              image={importedSummary.avatarUrl}
              size="xs"
            />
            <span>{importedSummary.text}</span>
          </div>
          <a
            href={importedSummary.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium underline hover:opacity-80"
          >
            Voir Armory
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {hasSearched && results.length === 0 && !error && (
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Aucun personnage trouvé sur AION2 Armory. Vous pouvez saisir les infos manuellement
          ci-dessous.
        </div>
      )}

      {results.length > 0 && (
        <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white/90 p-1.5 dark:border-slate-800 dark:bg-slate-950/90">
          {results.map((item) => {
            const isLoading = loadingProfileId === item.characterId;
            return (
              <button
                key={`${item.serverId}:${item.characterId}`}
                type="button"
                disabled={loadingProfileId !== null}
                onClick={() => handlePickCharacter(item)}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition hover:bg-indigo-500/10 disabled:opacity-50"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <UserAvatar name={item.name} image={item.profileImage} size="xs" />
                  <span className="truncate font-semibold text-slate-900 dark:text-white">
                    {item.name}
                  </span>
                  <span className="shrink-0 text-slate-500 dark:text-slate-400">
                    Niv. {item.level} · {item.serverName} ({item.region.toUpperCase()})
                  </span>
                </div>
                <span className="shrink-0 font-medium text-indigo-600 dark:text-indigo-300">
                  {isLoading ? "Chargement..." : "Choisir →"}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
