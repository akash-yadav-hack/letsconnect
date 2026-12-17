"use client";

export function ChatWallpaper() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0 bg-[#F4F5F8] dark:bg-[#0D0E12] transition-colors duration-200"
    >
      {/* Layer 1: Subtle 40x40 Geometric Grid */}
      <div
        className="absolute inset-0 dark:hidden"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(15,23,42,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.03) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      <div
        className="absolute inset-0 hidden dark:block"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      {/* Layer 2: Flowing Gradient Ribbons */}
      <div
        className="absolute -top-24 -right-24 h-[420px] w-[420px] rounded-full blur-[48px] dark:hidden"
        style={{
          background:
            "radial-gradient(circle, rgba(99,102,241,0.12) 0%, rgba(167,139,250,0.10) 50%, transparent 75%)",
        }}
      />
      <div
        className="absolute -bottom-28 -left-24 h-[440px] w-[440px] rounded-full blur-[48px] dark:hidden"
        style={{
          background:
            "radial-gradient(circle, rgba(255,90,95,0.12) 0%, rgba(167,139,250,0.08) 55%, transparent 75%)",
        }}
      />

      <div
        className="absolute -top-24 -right-24 h-[420px] w-[420px] rounded-full blur-[48px] hidden dark:block"
        style={{
          background:
            "radial-gradient(circle, rgba(99,102,241,0.25) 0%, rgba(139,92,246,0.18) 50%, transparent 75%)",
        }}
      />
      <div
        className="absolute -bottom-28 -left-24 h-[440px] w-[440px] rounded-full blur-[48px] hidden dark:block"
        style={{
          background:
            "radial-gradient(circle, rgba(255,90,95,0.22) 0%, rgba(139,92,246,0.14) 55%, transparent 75%)",
        }}
      />

      {/* Layer 3: Constellation Network & Minimal Chat Motifs */}
      <svg className="absolute inset-0 h-full w-full text-slate-700/[0.12] dark:text-white/[0.14]">
        <defs>
          <pattern
            id="baatcheet-constellation"
            width="240"
            height="240"
            patternUnits="userSpaceOnUse"
          >
            {/* Constellation lines */}
            <path
              d="M28 42 L86 24 L148 64 L112 118 Z M148 64 L208 40 M54 168 L112 118 L186 156 L216 208"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.9"
            />
            {/* Constellation nodes */}
            <circle cx="28" cy="42" r="2" fill="currentColor" />
            <circle cx="86" cy="24" r="2.2" fill="currentColor" />
            <circle cx="148" cy="64" r="2" fill="currentColor" />
            <circle cx="112" cy="118" r="2.5" fill="currentColor" />
            <circle cx="208" cy="40" r="1.8" fill="currentColor" />
            <circle cx="54" cy="168" r="2" fill="currentColor" />
            <circle cx="186" cy="156" r="2.2" fill="currentColor" />
            <circle cx="216" cy="208" r="1.8" fill="currentColor" />

            {/* Paper plane + dashed trail */}
            <path
              d="M174 96 L194 88 L186 108 L182 100 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M158 112 Q168 106 176 102"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="2.5 2.5"
            />

            {/* Minimal speech bubble */}
            <path
              d="M28 192 h18 a3 3 0 0 1 3 3 v9 a3 3 0 0 1 -3 3 h-10 l-5 4 v-4 h-3 a3 3 0 0 1 -3 -3 v-9 a3 3 0 0 1 3 -3 z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />

            {/* 4-point sparkles */}
            <path
              d="M132 190 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            <path
              d="M44 92 l1.5 3.5 l3.5 1.5 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1.5 z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#baatcheet-constellation)" />
      </svg>
    </div>
  );
}
