import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/lib/ThemeProvider";
import { AuthProvider } from "@/lib/authContext";
import { siteUrl } from "@/lib/siteUrl";
import "./globals.css";

// Self-hosted Inter (replaces a render-blocking Google Fonts @import). Not preloaded: the landing page uses its own
// fonts, and the app pages fetch Inter on demand with a swap fallback.
const inter = Inter({ subsets: ["latin", "latin-ext", "vietnamese"], variable: "--font-inter", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "StudyForward - Học tiếng Anh tự định hướng",
  description: "Nền tảng Tự học Tiếng Anh thông minh với phương pháp chép chính tả và tự tạo lộ trình cá nhân. Từ vựng, ngữ pháp, Youtube Shadowing.",
  openGraph: {
    title: "StudyForward - Học tiếng Anh tự định hướng",
    description: "Nền tảng Tự học Tiếng Anh thông minh với phương pháp chép chính tả và tự tạo lộ trình cá nhân.",
    url: "/",
    siteName: "StudyForward",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }]
  },
  icons: {
    icon: "/favicon.png",
    shortcut: "/favicon.png",
    apple: "/brand-logo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

import { ToastContainer } from "@/components/ui/ToastContainer";
import { PresenceProvider } from "@/components/presence/Presence";
import { TetMusicProvider } from "@/components/learning/tet/useTetMusic";
import { SkyBackground } from "@/components/SkyBackground";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className={inter.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Runs before first paint. (1) Applies the saved or system theme, so dark-mode visitors never see a light flash while ThemeProvider waits for hydration (same rule as ThemeProvider). (2) A saved login hides the landing page so a returning visitor does not see it flash before the redirect (see AuthRedirect). */}
        <script
          dangerouslySetInnerHTML={{
            __html: "try{var d=document.documentElement,t=localStorage.getItem(\"theme\");if(t?t===\"dark\":matchMedia(\"(prefers-color-scheme: dark)\").matches)d.classList.add(\"dark\");if(localStorage.getItem(\"accessToken\")||sessionStorage.getItem(\"accessToken\")||localStorage.getItem(\"user\")||sessionStorage.getItem(\"user\"))d.classList.add(\"lp-redirecting\")}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-dvh bg-[var(--bg-base)] text-[var(--text-primary)] transition-colors duration-300" suppressHydrationWarning>
        <AuthProvider>
          <ThemeProvider>
            <SkyBackground />
            <TetMusicProvider>
              <PresenceProvider>{children}</PresenceProvider>
            </TetMusicProvider>
            <ToastContainer />
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
