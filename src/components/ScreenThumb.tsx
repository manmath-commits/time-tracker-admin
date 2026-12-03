import { Lock } from "lucide-react";
import type { Shot } from "../lib/data";

// A believable fake desktop capture, drawn per application, so the prototype shows realistic screenshots
// instead of grey boxes. Deterministic per shot seed.
function lines(seed: number, n: number, x: number, y: number, w: number, gap: number, color: string, op = 0.55) {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: n }, (_, i) => {
    const indent = Math.floor(r() * 3) * 14;
    const len = 30 + r() * (w - indent - 30);
    return <rect key={i} x={x + indent} y={y + i * gap} width={len} height={5} rx={1} fill={color} opacity={op} />;
  });
}

function Body({ app, seed }: { app: string; seed: number }) {
  switch (app) {
    case "VS Code":
      return (<>
        <rect y="22" width="320" height="178" fill="#1e1e1e" />
        <rect y="22" width="46" height="178" fill="#252526" />
        <rect x="46" y="22" width="64" height="178" fill="#1b1b1c" />
        {lines(seed, 6, 54, 34, 50, 14, "#8a8a8a", 0.5)}
        {lines(seed + 3, 9, 122, 38, 180, 15, "#9cdcfe", 0.7)}
        {lines(seed + 9, 6, 122, 40, 180, 15, "#ce9178", 0.55)}
        <rect y="190" width="320" height="10" fill="#007acc" />
      </>);
    case "Terminal":
      return (<>
        <rect y="22" width="320" height="178" fill="#0e0f10" />
        {lines(seed, 11, 10, 34, 250, 14, "#4ade80", 0.75)}
        <rect x="10" y="184" width="6" height="9" fill="#4ade80" />
      </>);
    case "Figma":
      return (<>
        <rect y="22" width="320" height="178" fill="#e9e9ec" />
        <rect y="22" width="58" height="178" fill="#2c2c2c" />
        <rect x="262" y="22" width="58" height="178" fill="#2c2c2c" />
        <rect x="84" y="44" width="150" height="120" fill="#fff" />
        <rect x="94" y="54" width="62" height="40" fill="#ef3c39" opacity=".85" />
        <rect x="164" y="54" width="60" height="9" fill="#bbb" /><rect x="164" y="70" width="48" height="9" fill="#ddd" />
        <rect x="94" y="104" width="130" height="50" fill="#f1efe8" />
        {lines(seed, 6, 66, 38, 38, 15, "#aaa", 0.5)}
      </>);
    case "Slack":
      return (<>
        <rect y="22" width="320" height="178" fill="#ffffff" />
        <rect y="22" width="64" height="178" fill="#3f0e40" />
        {lines(seed, 5, 10, 36, 44, 16, "#e8d5ea", 0.6)}
        {Array.from({ length: 5 }, (_, i) => (
          <g key={i}><rect x="78" y={36 + i * 28} width="16" height="16" rx="3" fill={["#e8912d", "#2eb67d", "#36c5f0", "#ecb22e", "#e01e5a"][i]} />
            <rect x="102" y={36 + i * 28} width={60 + ((seed * (i + 3)) % 90)} height="5" fill="#222" opacity=".7" />
            <rect x="102" y={46 + i * 28} width={120 + ((seed * (i + 5)) % 110)} height="5" fill="#999" opacity=".5" /></g>
        ))}
      </>);
    case "Notion":
      return (<>
        <rect y="22" width="320" height="178" fill="#fff" />
        <rect y="22" width="58" height="178" fill="#f7f6f3" />
        <rect x="84" y="40" width="130" height="12" fill="#222" opacity=".85" />
        {lines(seed, 10, 84, 68, 200, 13, "#555", 0.45)}
      </>);
    case "DataGrip":
      return (<>
        <rect y="22" width="320" height="178" fill="#2b2d30" />
        <rect y="22" width="70" height="178" fill="#232527" />
        {lines(seed, 5, 10, 34, 50, 15, "#888", 0.5)}
        {lines(seed + 2, 5, 80, 34, 220, 14, "#cc7832", 0.65)}
        <rect x="78" y="112" width="232" height="80" fill="#1e1f22" />
        {Array.from({ length: 5 }, (_, i) => <rect key={i} x="84" y={118 + i * 14} width="220" height="1" fill="#555" />)}
      </>);
    default: // Chrome-like web page
      return (<>
        <rect y="22" width="320" height="178" fill="#fff" />
        <rect y="22" width="320" height="20" fill="#f1f3f4" />
        <rect x="40" y="27" width="190" height="10" rx="5" fill="#fff" stroke="#dadce0" />
        <rect x="14" y="56" width="110" height="9" fill="#222" opacity=".8" />
        {lines(seed, 5, 14, 76, 150, 14, "#666", 0.45)}
        <rect x="186" y="56" width="120" height="72" fill={`hsl(${seed % 360} 35% 78%)`} />
        {lines(seed + 5, 3, 186, 140, 110, 13, "#888", 0.4)}
      </>);
  }
}

export function ScreenThumb({ shot, large }: { shot: Pick<Shot, "app" | "title" | "seed" | "blurred">; large?: boolean }) {
  return (
    <div className={`shot__img${shot.blurred ? " blur" : ""}`}>
      <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${shot.app}: ${shot.title}`}>
        <rect width="320" height="200" fill="#d8d6cf" />
        <rect width="320" height="22" fill="#f4f3ef" />
        <circle cx="10" cy="11" r="3" fill="#ef6a5e" /><circle cx="21" cy="11" r="3" fill="#f5be4f" /><circle cx="32" cy="11" r="3" fill="#61c554" />
        <text x="160" y="14.5" fontSize="8" textAnchor="middle" fill="#555" fontFamily="sans-serif">{shot.title}</text>
        <Body app={shot.app} seed={shot.seed} />
      </svg>
      {shot.blurred && (
        <span className="shot__badge"><Lock size={10} />{large ? "Blurred by project policy" : "Blurred"}</span>
      )}
    </div>
  );
}
