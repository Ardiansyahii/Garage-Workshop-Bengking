"use client";

const VARIANTS = {
  primary:
    "bg-accent text-white hover:bg-accent-hover shadow-lg shadow-red-600/20",
  secondary:
    "bg-surface-2 text-text border border-border hover:bg-surface",
  ghost: "bg-transparent text-text hover:bg-surface-2",
  danger: "bg-red-600 text-white hover:bg-red-700",
  outline:
    "bg-transparent text-text border border-border hover:bg-surface-2",
};

const SIZES = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-5 py-3 text-base",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  ...props
}) {
  const { disabled, ...buttonProps } = props;

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant] ?? VARIANTS.primary} ${SIZES[size] ?? SIZES.md} ${className}`}
      {...buttonProps}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}