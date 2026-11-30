import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import ThemeToggle from "@/components/ThemeToggle";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "BengkelKu — Platform Booking Bengkel",
  description: "Platform booking bengkel otomotif. Kelola servis, booking, dan pelanggan dalam satu tempat.",
  keywords: ["bengkel", "booking", "servis", "otomotif", "workshop"],
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Script id="theme-init" strategy="beforeInteractive">
          {`
            (function () {
              try {
                var t = localStorage.getItem("bengkelku-theme");
                if (t === "light") {
                  document.documentElement.classList.add("light");
                } else if (
                  t !== "dark" &&
                  window.matchMedia("(prefers-color-scheme: light)").matches
                ) {
                  document.documentElement.classList.add("light");
                }
              } catch (e) {}
            })();
          `}
        </Script>
        {children}
        <footer className="mt-auto border-t border-zinc-200/60 bg-white/60 py-6 text-center text-xs text-zinc-500 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
          <div className="mx-auto max-w-6xl px-6">
            © {new Date().getFullYear()} BengkelKu. System Access.
          </div>
        </footer>
        <ThemeToggle />
      </body>
    </html>
  );
}
