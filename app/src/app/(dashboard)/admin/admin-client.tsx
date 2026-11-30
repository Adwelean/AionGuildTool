"use client";

import { CombatRole } from "@/generated/prisma/enums";
import {
  Bot,
  ImageIcon,
  Megaphone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Swords,
  Trash2,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { GuildLogo } from "@/components/layout/guild-branding";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { fileToResizedDataUrl } from "@/lib/image-upload";
import { COMBAT_ROLE_LABELS } from "@/lib/utils";
import type { AnnouncementVariant } from "@/lib/validators/schemas";

interface TemplateDTO {
  id: string;
  name: string;
  description: string | null;
  groupCount: number;
  groupSize: number;
  targetTanks: number;
  targetHeals: number;
  targetDps: number;
  targetSupport: number;
}

interface GameClassDTO {
  id: string;
  name: string;
  color: string;
  allowedRoles: CombatRole[];
  sortOrder: number;
}

interface DiscordGuildOption {
  id: string;
  name: string;
  channels: Array<{ id: string; name: string }>;
}

interface AdminClientProps {
  initialSettings: {
    guildName: string;
    guildLogoUrl: string | null;
    customBackgroundUrl: string | null;
    discordWebhookUrl: string | null;
    discordBotGuildId: string | null;
    discordBotChannelId: string | null;
    announcementTitle: string | null;
    announcementBody: string | null;
    announcementVariant: string;
  };
  initialTemplates: TemplateDTO[];
  initialClasses: GameClassDTO[];
  botTokenConfigured: boolean;
}

export function AdminClient({
  initialSettings,
  initialTemplates,
  initialClasses,
  botTokenConfigured,
}: AdminClientProps) {
  const router = useRouter();
  const [guildName, setGuildName] = useState(initialSettings.guildName);
  const [guildLogoUrl, setGuildLogoUrl] = useState(initialSettings.guildLogoUrl ?? "");
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState(
    initialSettings.customBackgroundUrl ?? ""
  );
  const [webhookUrl, setWebhookUrl] = useState(initialSettings.discordWebhookUrl ?? "");
  const [discordBotGuildId, setDiscordBotGuildId] = useState(
    initialSettings.discordBotGuildId ?? ""
  );
  const [discordBotChannelId, setDiscordBotChannelId] = useState(
    initialSettings.discordBotChannelId ?? ""
  );
  const [botUsername, setBotUsername] = useState<string | null>(null);
  const [botGuilds, setBotGuilds] = useState<DiscordGuildOption[]>([]);
  const [botLoading, setBotLoading] = useState(botTokenConfigured);
  const [botError, setBotError] = useState<string | null>(null);

  const [announcementTitle, setAnnouncementTitle] = useState(
    initialSettings.announcementTitle ?? ""
  );
  const [announcementBody, setAnnouncementBody] = useState(
    initialSettings.announcementBody ?? ""
  );
  const [announcementVariant, setAnnouncementVariant] = useState<AnnouncementVariant>(
    initialSettings.announcementVariant === "WARNING" ||
      initialSettings.announcementVariant === "URGENT" ||
      initialSettings.announcementVariant === "SUCCESS"
      ? initialSettings.announcementVariant
      : "INFO"
  );
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<"logo" | "bg" | null>(null);

  const applyDiscordChannelsResponse = useCallback(
    (json: {
      error?: string;
      botUsername?: string | null;
      guilds?: DiscordGuildOption[];
    }) => {
      if (json.error) {
        setBotError(json.error);
        return;
      }
      setBotError(null);
      setBotUsername(json.botUsername ?? null);
      const guilds = json.guilds ?? [];
      setBotGuilds(guilds);
      if (guilds.length > 0) {
        setDiscordBotGuildId((prev) => prev || guilds[0].id);
        const firstChannel = guilds[0].channels[0]?.id;
        if (firstChannel) {
          setDiscordBotChannelId((prev) => prev || firstChannel);
        }
      }
    },
    []
  );

  const loadDiscordChannels = useCallback(async () => {
    if (!botTokenConfigured) return;
    setBotLoading(true);
    setBotError(null);
    try {
      const res = await fetch("/api/admin/discord-channels");
      const json = await res.json();
      if (!res.ok) {
        setBotError(json.error ?? "Impossible de joindre l'API Discord");
        return;
      }
      applyDiscordChannelsResponse(json);
    } catch {
      setBotError("Erreur réseau lors du chargement des serveurs Discord.");
    } finally {
      setBotLoading(false);
    }
  }, [applyDiscordChannelsResponse, botTokenConfigured]);

  useEffect(() => {
    if (!botTokenConfigured) return;
    let cancelled = false;
    fetch("/api/admin/discord-channels")
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (cancelled) return;
        if (!ok) {
          setBotError(json.error ?? "Impossible de joindre l'API Discord");
          return;
        }
        applyDiscordChannelsResponse(json);
      })
      .catch(() => {
        if (!cancelled) {
          setBotError("Erreur réseau lors du chargement des serveurs Discord.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setBotLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [applyDiscordChannelsResponse, botTokenConfigured]);

  const [templates, setTemplates] = useState<TemplateDTO[]>(initialTemplates);
  const [tplForm, setTplForm] = useState({
    name: "",
    description: "",
    groupCount: 2,
    groupSize: 5,
    targetTanks: 2,
    targetHeals: 2,
    targetDps: 5,
    targetSupport: 1,
  });

  const [classes, setClasses] = useState<GameClassDTO[]>(initialClasses);
  const [clsForm, setClsForm] = useState({
    name: "",
    color: "#6366f1",
    allowedRoles: [CombatRole.DPS] as CombatRole[],
  });
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsMsg(null);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guildName,
        guildLogoUrl: guildLogoUrl.trim() || null,
        customBackgroundUrl: customBackgroundUrl.trim() || null,
        discordWebhookUrl: webhookUrl.trim() || null,
        discordBotGuildId: discordBotGuildId.trim() || null,
        discordBotChannelId: discordBotChannelId.trim() || null,
        announcementTitle: announcementTitle.trim() || null,
        announcementBody: announcementBody.trim() || null,
        announcementVariant,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setSettingsMsg("Paramètres enregistrés !");
      router.refresh();
    } else {
      setSettingsMsg(json.error ?? "Erreur");
    }
  }

  async function handleImageFileUpload(
    field: "logo" | "bg",
    file: File | undefined
  ) {
    if (!file) return;
    setUploadingField(field);
    setSettingsMsg(null);
    try {
      const dataUrl = await fileToResizedDataUrl(file, {
        maxDimension: field === "logo" ? 256 : 1920,
        quality: field === "logo" ? 0.9 : 0.82,
      });
      if (field === "logo") {
        setGuildLogoUrl(dataUrl);
      } else {
        setCustomBackgroundUrl(dataUrl);
      }
    } catch (err) {
      setSettingsMsg(err instanceof Error ? err.message : "Erreur import image");
    } finally {
      setUploadingField(null);
    }
  }

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    setAdminMsg(null);
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tplForm),
    });
    const json = await res.json();
    if (!res.ok) {
      setAdminMsg(json.error ?? "Erreur création modèle");
      return;
    }
    setTemplates((prev) => [...prev, json.template]);
    setTplForm({
      name: "",
      description: "",
      groupCount: 2,
      groupSize: 5,
      targetTanks: 2,
      targetHeals: 2,
      targetDps: 5,
      targetSupport: 1,
    });
  }

  async function handleDeleteTemplate(id: string) {
    const res = await fetch(`/api/templates/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    }
  }

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    setAdminMsg(null);
    const res = await fetch("/api/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...clsForm,
        sortOrder: classes.length + 1,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setAdminMsg(json.error ?? "Erreur création classe");
      return;
    }
    setClasses((prev) => [...prev, json.gameClass]);
    setClsForm({ name: "", color: "#6366f1", allowedRoles: [CombatRole.DPS] });
  }

  async function handleDeleteClass(id: string) {
    setAdminMsg(null);
    const res = await fetch(`/api/classes/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      setAdminMsg(json.error ?? "Impossible de supprimer cette classe");
      return;
    }
    setClasses((prev) => prev.filter((c) => c.id !== id));
  }

  function toggleRoleInClassForm(role: CombatRole) {
    setClsForm((prev) => {
      const exists = prev.allowedRoles.includes(role);
      const next = exists
        ? prev.allowedRoles.filter((r) => r !== role)
        : [...prev.allowedRoles, role];
      return { ...prev, allowedRoles: next.length > 0 ? next : [role] };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Administration de la Guilde
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Configurez le nom de la guilde, le Webhook Discord, les modèles de groupes et les classes
          d&apos;Aion 2.
        </p>
      </div>

      {adminMsg && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-200">
          {adminMsg}
        </div>
      )}

      {/* Paramètres généraux & Webhook */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Paramètres généraux, Bot Discord &amp; Webhook
          </CardTitle>
          <CardDescription>
            Configurez l&apos;identité de guilde, le salon du Bot Discord interactif (boutons
            Dispo / Absent + confirmation auto) ou un Webhook de secours.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                  Nom de la guilde
                </label>
                <Input
                  value={guildName}
                  onChange={(e) => setGuildName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                  URL Webhook Discord (secours si pas de bot)
                </label>
                <Input
                  placeholder="https://discord.com/api/webhooks/..."
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                />
              </div>
            </div>

            {/* Bot Discord interactif */}
            <div className="space-y-3 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.05] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Bot className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Bot Discord interactif
                  </span>
                  {botTokenConfigured ? (
                    <Badge className="border-emerald-500/40 bg-emerald-500/15 text-[10px] text-emerald-800 dark:text-emerald-300">
                      Token configuré{botUsername ? ` (${botUsername})` : ""}
                    </Badge>
                  ) : (
                    <Badge className="border-amber-500/40 bg-amber-500/15 text-[10px] text-amber-800 dark:text-amber-300">
                      DISCORD_BOT_TOKEN absent dans .env
                    </Badge>
                  )}
                </div>

                {botTokenConfigured && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={botLoading}
                    onClick={() => void loadDiscordChannels()}
                    className="h-7 px-2.5 text-xs"
                  >
                    <RefreshCw className={`h-3 w-3 ${botLoading ? "animate-spin" : ""}`} />
                    Actualiser les salons
                  </Button>
                )}
              </div>

              {botError && (
                <div className="text-xs text-rose-700 dark:text-rose-300">{botError}</div>
              )}

              {botGuilds.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                      Serveur Discord
                    </label>
                    <Select
                      value={discordBotGuildId}
                      onChange={(e) => {
                        const nextGuildId = e.target.value;
                        setDiscordBotGuildId(nextGuildId);
                        const g = botGuilds.find((item) => item.id === nextGuildId);
                        setDiscordBotChannelId(g?.channels[0]?.id ?? "");
                      }}
                    >
                      <option value="">-- Choisir un serveur --</option>
                      {botGuilds.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                      Salon par défaut des raids
                    </label>
                    <Select
                      value={discordBotChannelId}
                      onChange={(e) => setDiscordBotChannelId(e.target.value)}
                    >
                      <option value="">-- Choisir un salon --</option>
                      {(
                        botGuilds.find((g) => g.id === discordBotGuildId)?.channels ??
                        botGuilds[0]?.channels ??
                        []
                      ).map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          #{ch.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                      ID Serveur Discord (optionnel)
                    </label>
                    <Input
                      placeholder="Ex: 123456789012345678"
                      value={discordBotGuildId}
                      onChange={(e) => setDiscordBotGuildId(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                      ID Salon Discord par défaut
                    </label>
                    <Input
                      placeholder="Clic droit sur le salon → Copier l'identifiant"
                      value={discordBotChannelId}
                      onChange={(e) => setDiscordBotChannelId(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Pensez à lancer <code className="rounded bg-slate-200/70 px-1 py-0.5 dark:bg-slate-800">npm run bot</code> pour écouter les clics sur les boutons Dispo/Absent et exécuter la publication automatique des raids.
              </p>
            </div>

            <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-white/[0.08] dark:bg-slate-950/50 sm:grid-cols-2">
              {/* Logo de guilde */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Logo de la guilde (URL ou fichier)
                  </label>
                  {guildLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setGuildLogoUrl("")}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-500"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Réinitialiser
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <GuildLogo logoUrl={guildLogoUrl || null} guildName={guildName} size="md" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Input
                      placeholder="https://... ou importer ci-dessous"
                      value={guildLogoUrl.startsWith("data:") ? "(Image importée)" : guildLogoUrl}
                      onChange={(e) => setGuildLogoUrl(e.target.value)}
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingField === "logo" ? "Compression..." : "Importer un logo (PNG/JPG/WebP)"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageFileUpload("logo", e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Image de fond personnalisée */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Image de fond personnalisée (URL ou fichier)
                  </label>
                  {customBackgroundUrl && (
                    <button
                      type="button"
                      onClick={() => setCustomBackgroundUrl("")}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-500"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Retirer
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-200/70 text-slate-400 dark:border-white/10 dark:bg-slate-900">
                    {customBackgroundUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={customBackgroundUrl}
                        alt="Aperçu fond"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Input
                      placeholder="https://... (wallpaper Aion 2)"
                      value={
                        customBackgroundUrl.startsWith("data:")
                          ? "(Image importée)"
                          : customBackgroundUrl
                      }
                      onChange={(e) => setCustomBackgroundUrl(e.target.value)}
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingField === "bg" ? "Compression..." : "Importer un fond (JPG/PNG/WebP)"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageFileUpload("bg", e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-white/[0.08] dark:bg-slate-950/50">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Megaphone className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  Bandeau d&apos;annonce (Tableau de bord)
                </div>
                {(announcementTitle || announcementBody) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnnouncementTitle("");
                      setAnnouncementBody("");
                      setAnnouncementVariant("INFO");
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-500"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Effacer l&apos;annonce
                  </button>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <Input
                  placeholder="Titre de l'annonce (ex: Raid Dimanche 21h...)"
                  value={announcementTitle}
                  onChange={(e) => setAnnouncementTitle(e.target.value)}
                  className="sm:col-span-2"
                />
                <Select
                  value={announcementVariant}
                  onChange={(e) =>
                    setAnnouncementVariant(e.target.value as AnnouncementVariant)
                  }
                >
                  <option value="INFO">Style : Info (Bleu)</option>
                  <option value="WARNING">Style : Important (Ambre)</option>
                  <option value="URGENT">Style : Urgent (Rouge)</option>
                  <option value="SUCCESS">Style : Positif (Vert)</option>
                </Select>
              </div>
              <Textarea
                placeholder="Message visible par toute la guilde sur le tableau de bord (laisser vide pour masquer le bandeau)..."
                value={announcementBody}
                onChange={(e) => setAnnouncementBody(e.target.value)}
                rows={3}
              />
            </div>

            {settingsMsg && (
              <div className="text-xs text-emerald-700 dark:text-emerald-300">{settingsMsg}</div>
            )}
            <Button type="submit">
              <Save className="h-4 w-4" />
              Enregistrer
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Modèles de raids */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Swords className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Modèles de groupes paramétrables
            </CardTitle>
            <CardDescription>
              Définissez vos formats récurrents (ex: 2×5 pour 10 joueurs, 1×10, 4×5...).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">
                      {t.name}{" "}
                      <span className="text-xs text-indigo-600 dark:text-indigo-300">
                        ({t.groupCount}×{t.groupSize} = {t.groupCount * t.groupSize} places)
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Cible : {t.targetTanks}T / {t.targetHeals}H / {t.targetDps}D /{" "}
                      {t.targetSupport}S
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteTemplate(t.id)}
                    className="text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateTemplate}
              className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
            >
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Nouveau modèle
              </div>
              <Input
                placeholder="Nom (ex: Raid 10 Split 2x5)"
                required
                value={tplForm.name}
                onChange={(e) => setTplForm((f) => ({ ...f, name: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                    Nb groupes
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    value={tplForm.groupCount}
                    onChange={(e) =>
                      setTplForm((f) => ({ ...f, groupCount: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                    Taille groupe
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={24}
                    value={tplForm.groupSize}
                    onChange={(e) =>
                      setTplForm((f) => ({ ...f, groupSize: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-sky-700 dark:text-sky-300">
                    Tanks
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={tplForm.targetTanks}
                    onChange={(e) =>
                      setTplForm((f) => ({ ...f, targetTanks: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-emerald-700 dark:text-emerald-300">
                    Heals
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={tplForm.targetHeals}
                    onChange={(e) =>
                      setTplForm((f) => ({ ...f, targetHeals: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-rose-700 dark:text-rose-300">
                    DPS
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={tplForm.targetDps}
                    onChange={(e) =>
                      setTplForm((f) => ({ ...f, targetDps: Number(e.target.value) }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-amber-700 dark:text-amber-300">
                    Support
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={tplForm.targetSupport}
                    onChange={(e) =>
                      setTplForm((f) => ({ ...f, targetSupport: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" />
                Ajouter le modèle
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Classes de jeu */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Classes configurables (Aion 2)
            </CardTitle>
            <CardDescription>
              Personnalisez la liste des classes disponibles pour les personnages du roster.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: cls.color }}
                    />
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {cls.name}
                    </span>
                    <div className="flex gap-1">
                      {cls.allowedRoles.map((r) => (
                        <Badge key={r} className="text-[10px]">
                          {COMBAT_ROLE_LABELS[r]}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteClass(cls.id)}
                    className="text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateClass}
              className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
            >
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ajouter une classe
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Nom de la classe"
                  required
                  value={clsForm.name}
                  onChange={(e) => setClsForm((f) => ({ ...f, name: e.target.value }))}
                />
                <Input
                  type="color"
                  value={clsForm.color}
                  onChange={(e) => setClsForm((f) => ({ ...f, color: e.target.value }))}
                  className="w-14 p-1"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.values(CombatRole).map((role) => {
                  const selected = clsForm.allowedRoles.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => toggleRoleInClassForm(role)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        selected
                          ? "border-indigo-500 bg-indigo-500/15 text-indigo-800 dark:bg-indigo-600/30 dark:text-indigo-200"
                          : "border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                      }`}
                    >
                      {COMBAT_ROLE_LABELS[role]}
                    </button>
                  );
                })}
              </div>
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" />
                Ajouter la classe
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
