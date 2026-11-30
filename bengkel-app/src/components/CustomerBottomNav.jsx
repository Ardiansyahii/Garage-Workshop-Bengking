import Link from "next/link";
import { PlusCircle, UserRound, Wrench } from "lucide-react";

// Navigasi customer: bottom bar (mobile-first). Tetap dipakai di semua ukuran
// layar agar konsisten dengan layout mobile yang diminta.
export default function CustomerBottomNav({ user, activePage }) {
  const items = [
    {
      href: "/dashboard",
      key: "dashboard",
      label: "Dashboard",
      icon: Wrench,
    },
    {
      href: "/booking",
      key: "booking",
      label: "Buat Booking",
      icon: PlusCircle,
      primary: true,
    },
    {
      href: "/profile",
      key: "profile",
      label: "Profil",
      icon: UserRound,
    },
  ];

  return (
    <nav
      aria-label="Navigasi akun"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E5E5E5] bg-white/90 backdrop-blur-xl shadow-[0_-8px_30px_-12px_rgba(0,0,0,0.12)]"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-around gap-1 px-2 py-2 sm:px-4">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.key;
          if (item.primary) {
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition-all ${
                  active
                    ? "text-red-600"
                    : "text-[#4B5563] hover:text-[#111111]"
                }`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full shadow-lg transition-all ${
                    active
                      ? "bg-red-600 text-white shadow-red-600/30"
                      : "bg-[#111111] text-white shadow-black/20 hover:bg-[#333333]"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.25} />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          }
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition-all ${
                active
                  ? "text-red-600"
                  : "text-[#4B5563] hover:text-[#111111]"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={2.25} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
      {/* safe area untuk iOS */}
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}