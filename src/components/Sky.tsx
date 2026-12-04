/** Original decorative graphics inspired by the theme: silver crescent moon with a sleeping face,
 *  clustered silver stars, mirror-ball tile texture, and a small gold disco-ball sun. Pure SVG. */

function starPath(cx: number, cy: number, r: number) {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    d += `${i ? "L" : "M"}${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  }
  return d + "Z";
}

// [x%, y%, size] — clustered top-left and bottom-right, like a scattered handful
const STARS: [number, number, number][] = [
  [4, 4, 2.2], [11, 2, 1.4], [16, 8, 2.6], [7, 12, 1.6], [22, 4, 1.2], [3, 20, 1.8], [13, 17, 1.1],
  [26, 13, 1.5], [19, 24, 1], [8, 28, 1.3], [31, 6, 0.9], [36, 20, 0.8],
  [94, 72, 2.4], [86, 78, 1.6], [97, 84, 1.9], [80, 86, 2.2], [90, 92, 1.4], [72, 94, 1.2],
  [84, 66, 1], [96, 62, 1.3], [76, 80, 0.9], [64, 90, 0.8], [88, 98, 1.6],
  [60, 30, 0.6], [45, 52, 0.7], [20, 60, 0.6], [70, 50, 0.6],
];
const DUST: [number, number][] = [
  [50, 8], [42, 34], [58, 22], [30, 40], [68, 40], [12, 46], [88, 44], [52, 70], [34, 78], [10, 84], [62, 60],
];

export default function Sky() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#2A2142_0%,#141027_70%)]" />
      {/* faint mirror-ball mosaic */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.07]">
        <defs>
          <pattern id="tiles" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
            <rect x="1" y="1" width="12" height="12" rx="1" fill="#C9C6BC" />
          </pattern>
          <radialGradient id="fade" cx="20%" cy="80%" r="60%">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="fadeMask"><rect width="100%" height="100%" fill="url(#fade)" /></mask>
        </defs>
        <rect width="100%" height="100%" fill="url(#tiles)" mask="url(#fadeMask)" />
      </svg>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        {DUST.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={0.25} fill="#F5F0DC" opacity="0.6" className="twinkle" />
        ))}
        {STARS.map(([x, y, s], i) => (
          <path key={i} d={starPath(x, y, s)} fill="#E4E1D8" opacity={0.55 + (i % 4) * 0.1}
            className={i % 5 === 0 ? "twinkle" : undefined} />
        ))}
      </svg>
    </div>
  );
}

/** Silver crescent moon with a closed-eye sleeping profile. */
export function Moon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <linearGradient id="silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F5F0DC" />
          <stop offset="35%" stopColor="#C9C6BC" />
          <stop offset="60%" stopColor="#ECE9E0" />
          <stop offset="100%" stopColor="#8F8C86" />
        </linearGradient>
        <radialGradient id="glow"><stop offset="0%" stopColor="#F5F0DC" stopOpacity=".28" /><stop offset="100%" stopColor="#F5F0DC" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="55" cy="50" r="48" fill="url(#glow)" />
      {/* crescent: outer arc on the right, profile (forehead–nose–lips–chin) on the inner edge */}
      <path
        d="M52 6 C78 10 94 30 94 52 C94 76 76 94 52 96
           C64 88 70 80 70 74 C66 73 64 71 66 69 C63 68 62 66 64 64
           C60 62 60 60 62 58 C58 56 56 54 60 52
           C62 48 64 42 64 36 C64 22 60 12 52 6 Z"
        fill="url(#silver)" stroke="#8F8C86" strokeWidth="0.6"
      />
      {/* closed eye + brow */}
      <path d="M68 44 q5 4 10 0" stroke="#5E5B66" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M67 38 q6 -3 12 0" stroke="#8F8C86" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {/* foil crinkle highlights */}
      <path d="M80 24 l4 6 M86 60 l3 -5 M76 84 l5 -3 M84 40 l2 8" stroke="#FFFFFF" strokeOpacity=".6" strokeWidth="0.8" />
    </svg>
  );
}

/** Small gold disco-ball "sun" with rays — accent only. */
export function DiscoSun({ className = "" }: { className?: string }) {
  const tiles = [];
  for (let r = 0; r < 7; r++)
    for (let c = 0; c < 7; c++) {
      const fill = ["#E3C07A", "#F5F0DC", "#B8955A", "#EBD39E"][(r * 3 + c) % 4];
      tiles.push(<rect key={`${r}${c}`} x={6 + c * 4} y={6 + r * 4} width="3.5" height="3.5" fill={fill} />);
    }
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 12;
    return <circle key={i} cx={20 + 17.5 * Math.cos(a)} cy={20 + 17.5 * Math.sin(a)} r="1.1" fill="#E3C07A" />;
  });
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      {rays}
      <defs><clipPath id="sunball"><circle cx="20" cy="20" r="13" /></clipPath></defs>
      <circle cx="20" cy="20" r="13.5" fill="#2A2142" />
      <g clipPath="url(#sunball)">{tiles}</g>
      <path d="M28 8 l.9 2.2 2.2.9 -2.2.9 -.9 2.2 -.9 -2.2 -2.2 -.9 2.2 -.9z" fill="#fff" className="twinkle" />
    </svg>
  );
}
