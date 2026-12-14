import { UserRole } from "@/generated/prisma/enums";
import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Discord from "next-auth/providers/discord";
import { prisma } from "@/lib/db";

export function isDevAuthEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ENABLE_DEV_AUTH === "true";
}

export function isDiscordAuthConfigured(): boolean {
  return Boolean(process.env.AUTH_DISCORD_ID && process.env.AUTH_DISCORD_SECRET);
}

const providers: NextAuthConfig["providers"] = [];

if (isDiscordAuthConfigured()) {
  providers.push(
    Discord({
      clientId: process.env.AUTH_DISCORD_ID!,
      clientSecret: process.env.AUTH_DISCORD_SECRET!,
      issuer: "https://discord.com",
    })
  );
}

if (isDevAuthEnabled()) {
  providers.push(
    Credentials({
      id: "dev-login",
      name: "Mode Dev Local",
      credentials: {
        userId: { label: "User ID", type: "text" },
        quickRole: { label: "Role", type: "text" },
        displayName: { label: "Display Name", type: "text" },
      },
      async authorize(credentials) {
        if (!isDevAuthEnabled()) return null;

        const userId = typeof credentials?.userId === "string" ? credentials.userId : "";
        if (userId) {
          const existing = await prisma.user.findUnique({ where: { id: userId } });
          if (!existing) return null;
          return {
            id: existing.id,
            name: existing.displayName,
            image: existing.avatarUrl,
            role: existing.role,
          };
        }

        const quickRole =
          typeof credentials?.quickRole === "string" &&
          Object.values(UserRole).includes(credentials.quickRole as UserRole)
            ? (credentials.quickRole as UserRole)
            : UserRole.MEMBER;

        const displayName =
          typeof credentials?.displayName === "string" && credentials.displayName.trim()
            ? credentials.displayName.trim()
            : `Dev-${quickRole}`;

        const created = await prisma.user.create({
          data: {
            displayName,
            role: quickRole,
            isShadow: false,
            notes: "Compte créé via le mode dev local",
          },
        });

        return {
          id: created.id,
          name: created.displayName,
          image: created.avatarUrl,
          role: created.role,
        };
      },
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  trustHost:
    Boolean(process.env.AUTH_URL || process.env.NEXTAUTH_URL) ||
    process.env.AUTH_TRUST_HOST === "true" ||
    isDevAuthEnabled(),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "discord" || !profile) {
        return true;
      }

      const discordId = String(profile.id ?? account.providerAccountId);
      const rawUsername =
        typeof (profile as { username?: unknown }).username === "string"
          ? (profile as { username: string }).username.toLowerCase()
          : null;
      const globalName =
        typeof (profile as { global_name?: unknown }).global_name === "string"
          ? (profile as { global_name: string }).global_name
          : null;
      const displayName = globalName || rawUsername || user.name || "Joueur";
      const avatarUrl = user.image ?? null;

      const isInitialAdmin =
        Boolean(process.env.INITIAL_ADMIN_DISCORD_ID) &&
        process.env.INITIAL_ADMIN_DISCORD_ID === discordId;

      const existingByDiscordId = await prisma.user.findUnique({
        where: { discordId },
      });

      if (existingByDiscordId) {
        await prisma.user.update({
          where: { id: existingByDiscordId.id },
          data: {
            displayName,
            discordUsername: rawUsername ?? existingByDiscordId.discordUsername,
            avatarUrl,
            isShadow: false,
            role: isInitialAdmin ? UserRole.ADMIN : existingByDiscordId.role,
          },
        });
        user.id = existingByDiscordId.id;
        return true;
      }

      // Auto-matching avec une fiche Shadow Roster si le pseudo Discord correspond
      if (rawUsername) {
        const shadowMatch = await prisma.user.findFirst({
          where: {
            discordUsername: rawUsername,
            discordId: null,
            isShadow: true,
          },
        });

        if (shadowMatch) {
          const claimed = await prisma.user.update({
            where: { id: shadowMatch.id },
            data: {
              discordId,
              displayName: shadowMatch.displayName || displayName,
              avatarUrl,
              isShadow: false,
              role: isInitialAdmin
                ? UserRole.ADMIN
                : shadowMatch.role === UserRole.PENDING
                  ? UserRole.MEMBER
                  : shadowMatch.role,
            },
          });
          user.id = claimed.id;
          return true;
        }
      }

      const created = await prisma.user.create({
        data: {
          discordId,
          discordUsername: rawUsername,
          displayName,
          avatarUrl,
          isShadow: false,
          role: isInitialAdmin ? UserRole.ADMIN : UserRole.PENDING,
        },
      });
      user.id = created.id;
      return true;
    },

    async jwt({ token, user, account, profile }) {
      if (account?.provider === "discord") {
        const discordId = String(profile?.id ?? account.providerAccountId);
        const byDiscord = await prisma.user.findUnique({
          where: { discordId },
          select: { id: true },
        });
        if (byDiscord) {
          token.userId = byDiscord.id;
        }
      } else if (user?.id) {
        token.userId = user.id;
      }

      if (!token.userId) {
        return null;
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: token.userId as string },
        select: {
          id: true,
          role: true,
          displayName: true,
          avatarUrl: true,
          status: true,
        },
      });

      if (!dbUser) {
        return null;
      }

      token.role = dbUser.role;
      token.name = dbUser.displayName;
      token.picture = dbUser.avatarUrl;
      token.memberStatus = dbUser.status;

      return token;
    },

    async session({ session, token }) {
      if (session.user && token.userId) {
        session.user.id = token.userId as string;
        session.user.role = (token.role as UserRole) ?? UserRole.PENDING;
        session.user.name = (token.name as string) ?? session.user.name;
        session.user.image = (token.picture as string | null) ?? null;
      }
      return session;
    },
  },
});
