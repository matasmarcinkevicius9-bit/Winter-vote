/** Original decorative night sky: crescent moon, silver stars, disco-ball glints. Pure SVG, no images. */
const STARS: [number, number, number][] = [
  [8, 6, 1.4], [22, 14, 0.9], [37, 4, 1.1], [55, 10, 0.8], [71, 18, 1.3], [88, 7, 1],
  [93, 26, 0.7], [14, 30, 0.8], [46, 24, 0.6], [80, 38, 0.9], [5, 52, 1.1], [30, 46, 0.7],
  [62, 44, 0.6], [96, 58, 1.2], [18, 70, 0.9], [50, 64, 0.7], [75, 72, 1], [9, 88, 0.8],
  [40, 84, 1.1], [66, 92, 0.7], [90, 86, 0.9], [27, 96, 0.6],
];
const SPARKLES: [number, number, number][] = [
  [84, 12, 3.2], [12, 18, 2.4], [70, 58, 2], [24, 78, 2.6], [92, 74, 1.8],
];

function Sparkle({ x, y, s }: { x: number; y: number; s: number }) {
  const p = `M ${x} ${y - s} Q ${x} ${y} ${x + s} ${y} Q ${x} ${y} ${x} ${y + s} Q ${x} ${y} ${x - s} ${y} Q ${x} ${y} ${x} ${y - s} Z`;
  return <path d={p} fill="#F5F0DC" opacity="0.85" className="twinkle" />;
}

export default function Sky() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#2A2142_0%,#141027_65%)]" />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        {STARS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r * 0.35} fill="#C9C6BC" opacity={0.5 + (i % 3) * 0.15} />
        ))}
        {SPARKLES.map(([x, y, s], i) => (
          <Sparkle key={i} x={x} y={y} s={s * 0.5} />
        ))}
      </svg>
    </div>
  );
}

export function Moon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F5F0DC" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#F5F0DC" stopOpacity="0" />
        </radialGradient>
        <mask id="crescent">
          <rect width="64" height="64" fill="black" />
          <circle cx="30" cy="32" r="18" fill="white" />
          <circle cx="39" cy="26" r="16" fill="black" />
        </mask>
      </defs>
      <circle cx="30" cy="32" r="30" fill="url(#moonGlow)" />
      <circle cx="30" cy="32" r="18" fill="#F5F0DC" mask="url(#crescent)" />
      <path d="M50 12 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z" fill="#E3C07A" />
    </svg>
  );
}

/** Small faceted disco ball. */
export function DiscoBall({ className = "" }: { className?: string }) {
  const tiles = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const shade = ["#C9C6BC", "#F5F0DC", "#8E8A9E", "#E8E4D6"][(row * 2 + col) % 4];
      tiles.push(<rect key={`${row}-${col}`} x={4 + col * 4} y={4 + row * 4} width="3.6" height="3.6" fill={shade} />);
    }
  }
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <clipPath id="ball"><circle cx="16" cy="16" r="12" /></clipPath>
      </defs>
      <circle cx="16" cy="16" r="12.5" fill="#2A2142" />
      <g clipPath="url(#ball)">{tiles}</g>
      <path d="M24 5 l.8 2 2 .8 -2 .8 -.8 2 -.8 -2 -2 -.8 2 -.8z" fill="#F5F0DC" className="twinkle" />
    </svg>
  );
}
