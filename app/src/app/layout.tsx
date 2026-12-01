import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "GuildTool — Organisation de raids Aion 2",
  description:
    "Recensement de guilde, disponibilités hebdomadaires et planificateur de raids paramétrable.",
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('guildtool-theme');
    var theme = stored === 'light' || stored === 'dark' ? stored : 'dark';
    document.documentElement.classList.toggle('dark', theme === 'dark');
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="dark" suppressHydrationWarning>
      <body className="min-h-screen text-slate-900 antialiased dark:text-slate-100">
        <Script id="guildtool-theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        {children}
      </body>
    </html>
  );
}
