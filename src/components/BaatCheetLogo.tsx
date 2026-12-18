"use client";

export function BaatCheetLogo({
  size = 32,
  showWordmark = true,
  className = "",
}: {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <div className="rounded-xl bg-white/95 dark:bg-white/[0.08] p-1 border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-center shrink-0">
        <img
          src="/images/baatcheet-logo.png"
          alt="BaatCheet Logo"
          className="object-contain shrink-0"
          style={{ width: size, height: size }}
        />
      </div>
      {showWordmark && (
        <span className="font-bold tracking-tight text-base">
          <span className="text-slate-900 dark:text-white">Baat</span>
          <span className="text-[#FF5A5F]">Cheet</span>
        </span>
      )}
    </div>
  );
}
