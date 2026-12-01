import type { SVGProps } from "react";

/** A stitched pocket ("saku") holding banknotes and a coin. Decorative only. */
export function PocketArt(props: SVGProps<SVGSVGElement>) {
  return (
    <svg aria-hidden="true" viewBox="0 0 240 180" {...props}>
      {/* back banknote */}
      <g transform="rotate(11 148 76)">
        <rect x="100" y="40" width="96" height="70" rx="7" fill="#7fd6b1" />
        <rect x="107" y="47" width="82" height="56" rx="4" fill="none" stroke="#2f9e76" strokeWidth="2" />
      </g>
      {/* front banknote */}
      <g transform="rotate(-9 100 70)">
        <rect x="50" y="28" width="104" height="82" rx="7" fill="#e4f8ee" />
        <rect x="57" y="35" width="90" height="68" rx="4" fill="none" stroke="#5cbd97" strokeWidth="2" />
        <text x="102" y="63" textAnchor="middle" fontSize="22" fontWeight="700" fill="#00664b">
          Rp
        </text>
      </g>
      {/* coin */}
      <circle cx="178" cy="61" r="27" fill="#f4c453" />
      <circle cx="178" cy="61" r="20" fill="none" stroke="#c98f1f" strokeWidth="2.5" />
      <path d="M170 53a12 12 0 0 1 12-5" fill="none" stroke="#fff3cc" strokeWidth="3" strokeLinecap="round" />

      {/* pocket */}
      <path d="M40 76h160v56q0 11-10 15l-64 27q-6 3-12 0l-64-27q-10-4-10-15Z" fill="#12946f" />
      <path d="M40 76h160v15H40Z" fill="#17a67d" />
      <g fill="none" stroke="#c4f1dd" strokeWidth="2" strokeDasharray="6 5" strokeLinecap="round">
        <path d="M46 97h148" />
        <path d="M48 104v28q0 6 6 9l62 26q4 2 8 0l62-26q6-3 6-9v-28" />
      </g>
      {/* rivets */}
      <g fill="#f4c453" stroke="#c98f1f" strokeWidth="1.5">
        <circle cx="49" cy="84" r="4" />
        <circle cx="191" cy="84" r="4" />
      </g>
    </svg>
  );
}
