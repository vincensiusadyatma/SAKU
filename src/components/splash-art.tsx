import { PocketArt } from "./pocket-art";

/** Isometric block: (x, y) is the centre of its top face. */
function Block({ x, y, w, d, colors }: { x: number; y: number; w: number; d: number; colors: string[] }) {
  const [top, left, right] = colors;
  return (
    <g>
      <path d={`M${x} ${y - w / 2}L${x + w} ${y}L${x} ${y + w / 2}L${x - w} ${y}Z`} fill={top} />
      <path d={`M${x - w} ${y}L${x} ${y + w / 2}v${d}L${x - w} ${y + d}Z`} fill={left} />
      <path d={`M${x + w} ${y}L${x} ${y + w / 2}v${d}L${x + w} ${y + d}Z`} fill={right} />
    </g>
  );
}

/** Decorative scene for the mobile welcome screen. */
export function SplashArt({ className }: { className?: string }) {
  return (
    // viewBox covers every shape: the lowest block reaches y=356, so the bottom must extend past 340.
    <svg aria-hidden="true" viewBox="0 60 390 300" preserveAspectRatio="xMidYMid meet" className={className}>
      <Block x={268} y={188} w={112} d={96} colors={["#2bb58c", "#0b7f60", "#075e47"]} />
      <Block x={108} y={222} w={108} d={70} colors={["#f6cf6b", "#d9a12e", "#b98318"]} />

      {/* soft contact shadows */}
      <ellipse cx="272" cy="193" rx="55" ry="11" fill="#003d2d" opacity="0.25" />
      <ellipse cx="92" cy="224" rx="50" ry="13" fill="#6b4a05" opacity="0.2" />

      <PocketArt x={176} y={48} width={194} height={146} />

      {/* coin stack */}
      {[214, 201, 188, 175].map((y) => (
        <g key={y}>
          <path d={`M54 ${y}v9a38 13 0 0 0 76 0v-9Z`} fill="#b98318" />
          <ellipse cx="92" cy={y} rx="38" ry="13" fill="#f4c453" stroke="#c98f1f" strokeWidth="2" />
        </g>
      ))}

      <Block x={196} y={282} w={84} d={32} colors={["#c8f0df", "#86d4b5", "#5fbb98"]} />

      {/* standing coin */}
      <ellipse cx="198" cy="284" rx="30" ry="8" fill="#003d2d" opacity="0.2" />
      <circle cx="200" cy="248" r="36" fill="#b98318" />
      <circle cx="195" cy="248" r="36" fill="#f4c453" />
      <circle cx="195" cy="248" r="27" fill="none" stroke="#c98f1f" strokeWidth="3" />
      <text x="195" y="257" textAnchor="middle" fontSize="24" fontWeight="700" fill="#8a5f0a">
        Rp
      </text>
    </svg>
  );
}
