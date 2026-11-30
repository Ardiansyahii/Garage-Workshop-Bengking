import { FolderSearch } from "lucide-react";

// EmptyState: theme-aware via variant. Default "light" karena dipakai di halaman
// customer (light-only). Gunakan variant="dark" bila dipakai di area admin.
export default function EmptyState({
  icon: Icon = FolderSearch,
  title = "Data Tidak Ditemukan",
  description = "Belum ada informasi atau riwayat data yang tersedia saat ini.",
  actionText,
  onAction,
  variant = "light",
}) {
  const isDark = variant === "dark";
  const shell = isDark
    ? "bg-zinc-950/85 backdrop-blur-md border-zinc-900 shadow-2xl"
    : "bg-white/90 backdrop-blur-md border-[#E5E5E5] shadow-[0_8px_30px_-12px_rgba(0,0,0,0.1)]";
  const iconWrap = isDark
    ? "bg-zinc-900 border-zinc-800 text-red-500"
    : "bg-[#F7F7F7] border-[#E5E5E5] text-red-600";
  const titleCls = isDark ? "text-white" : "text-[#111111]";
  const descCls = isDark ? "text-zinc-400" : "text-[#6B7280]";

  return (
    <div className={`${shell} p-10 sm:p-14 rounded-3xl text-center border space-y-4 my-6`}>
      <div className={`w-16 h-16 border rounded-2xl flex items-center justify-center mx-auto shadow-inner ${iconWrap}`}>
        <Icon className="w-8 h-8 animate-bounce" />
      </div>
      <div className="space-y-1 max-w-sm mx-auto">
        <h3 className={`text-base font-black tracking-tight ${titleCls}`}>
          {title}
        </h3>
        <p className={`text-xs leading-relaxed ${descCls}`}>{description}</p>
      </div>
      {actionText && onAction && (
        <button
          onClick={onAction}
          className="bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition shadow-lg shadow-red-600/20 cursor-pointer inline-flex items-center gap-1.5 mt-2"
        >
          {actionText}
        </button>
      )}
    </div>
  );
}
