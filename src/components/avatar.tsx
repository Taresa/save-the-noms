import type { AvatarKey } from "@/db/schema";

export const AVATAR_LABEL: Record<AvatarKey, string> = {
  tomato: "Tomato",
  carrot: "Carrot",
  avocado: "Avocado",
  lemon: "Lemon",
  blueberry: "Blueberry",
  broccoli: "Broccoli",
  strawberry: "Strawberry",
  bread: "Bread",
};

const SIZES = { sm: "size-6 text-[0.625rem]", md: "size-8 text-xs", lg: "size-10 text-sm", xl: "size-14 text-lg" } as const;

// Fills behind initials. Ink text goes on all of them, per the accent rule in globals.css.
const INITIAL_FILLS = ["bg-tangerine/40", "bg-sun/50", "bg-tomato/35", "bg-berry/30", "bg-grape/25", "bg-sky/35", "bg-leaf/40"];

/** Where the face goes on each character. */
const ART: Record<AvatarKey, { bg: string; face: number; body: React.ReactNode }> = {
  tomato: {
    bg: "#d8f8e6",
    face: 23,
    body: (
      <>
        <circle cx="20" cy="23" r="13" fill="#ff5d62" />
        <path d="M20 13l-7-2 5-1 2-5 2 5 5 1z" fill="#047a4e" />
      </>
    ),
  },
  carrot: {
    bg: "#e3f4ff",
    face: 18,
    body: (
      <>
        <path d="M20 12c-6-8-9-4-4 1zm0 0c0-10 5-9 2 0zm0 0c6-8 10-3 3 2z" fill="#2ecc71" />
        <path d="M10 15q10-6 20 0L22 36q-2 3-4 0z" fill="#ff8a1f" />
      </>
    ),
  },
  avocado: {
    bg: "#fff0d6",
    face: 18,
    body: (
      <>
        <path d="M20 4c-6 0-7 9-10 15-4 8 0 18 10 18s14-10 10-18c-3-6-4-15-10-15z" fill="#047a4e" />
        <path d="M20 7c-4 0-5 8-8 13-3 7 1 14 8 14s11-7 8-14c-3-5-4-13-8-13z" fill="#d9f27e" />
        <circle cx="20" cy="28" r="4.5" fill="#8a5a2b" />
      </>
    ),
  },
  lemon: {
    bg: "#efe8ff",
    face: 21,
    body: (
      <>
        <ellipse cx="20" cy="21" rx="15" ry="12" fill="#ffd83d" />
        <circle cx="5.5" cy="21" r="2.5" fill="#ffd83d" />
        <circle cx="34.5" cy="21" r="2.5" fill="#ffd83d" />
      </>
    ),
  },
  blueberry: {
    bg: "#ffe4f1",
    face: 23,
    body: (
      <>
        <circle cx="20" cy="22" r="14" fill="#8fa8ff" />
        <path d="M20 8l2 3 4-1-2 4h-8l-2-4 4 1z" fill="#4a5fc4" />
      </>
    ),
  },
  broccoli: {
    bg: "#fff0d6",
    face: 17,
    body: (
      <>
        <path d="M16 22h8l2 13q-6 3-12 0z" fill="#b8e986" />
        <circle cx="12" cy="18" r="7" fill="#2ecc71" />
        <circle cx="28" cy="18" r="7" fill="#2ecc71" />
        <circle cx="20" cy="14" r="10" fill="#2ecc71" />
        <circle cx="20" cy="20" r="7" fill="#2ecc71" />
      </>
    ),
  },
  strawberry: {
    bg: "#e3f4ff",
    face: 20,
    body: (
      <>
        <path d="M7 16c0-8 8-7 13-5 5-2 13-3 13 5S25 37 20 37 7 24 7 16z" fill="#ff6f9f" />
        <path d="M20 12l-9-3 7-1 2-4 2 4 7 1z" fill="#047a4e" />
      </>
    ),
  },
  bread: {
    bg: "#d8f8e6",
    face: 22,
    body: (
      <>
        <path d="M9 34V20c-8-4-2-13 11-13s19 9 11 13v14z" fill="#c9792f" />
        <path d="M12 31V18c-5-3 0-8 8-8s13 5 8 8v13z" fill="#ffd9a0" />
      </>
    ),
  },
};

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "?";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** A volunteer's picture: the character they picked, or their initials. Decorative, so the name must appear beside it. */
export function Avatar({ avatar, name, size = "md" }: { avatar: AvatarKey | null | undefined; name: string; size?: keyof typeof SIZES }) {
  const shape = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${SIZES[size]}`;
  const art = avatar ? ART[avatar] : undefined;
  if (!art) {
    const fill = INITIAL_FILLS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % INITIAL_FILLS.length];
    return (
      <span aria-hidden="true" className={`${shape} ${fill} font-sans font-semibold text-ink`}>
        {initials(name)}
      </span>
    );
  }
  const y = art.face;
  return (
    <span aria-hidden="true" className={shape}>
      <svg viewBox="0 0 40 40" className="size-full">
        <rect width="40" height="40" fill={art.bg} />
        {art.body}
        <circle cx="16" cy={y} r="1.7" fill="#2b2140" />
        <circle cx="24" cy={y} r="1.7" fill="#2b2140" />
        <path d={`M16.5 ${y + 3.5}q3.5 3 7 0`} fill="none" stroke="#2b2140" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}
