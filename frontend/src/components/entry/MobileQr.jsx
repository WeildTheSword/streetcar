import { useState, useSyncExternalStore } from "react";
import { useInRouterContext, useLocation } from "react-router-dom";
/* its own file, never inlined, so the page asks for mobile-qr.svg by name */
import mobileQr from "@/assets/mobile-qr.svg?no-inline";

/**
 * Where the QR sends a phone. A placeholder until the phone app has a home
 * of its own; change it here, then redraw the QR with
 * `python3 frontend/scripts/build-mobile-qr.py` (its `--check` fails until you do).
 */
export const MOBILE_APP_URL = "https://streetcar-nola.vercel.app/mobile";

/* the welcome page, and only it (SCRUM-218) */
const PAGES = new Set(["/start", "/sign-in"]);
/* Which windows it shows in. Under 768px the visitor is already on a phone.
   The burst is never drawn under 150px wide (its QR about 73px, 2px a module,
   so a phone can read it), and never over the headline, lede or card. From
   922px EntryPage sets the headline beside the card, and until 1360px the
   headline reaches so near the card that 150px fits nowhere: there it is
   hidden rather than shrunk. WelcomeScene's BURST_AT places it in the rest. */
const PHONE_UP = "(min-width: 768px)";
const TWO_COLUMNS = "(min-width: 922px)";
const ROOM_BESIDE_CARD = "(min-width: 1360px)";
const QUERIES = [PHONE_UP, TWO_COLUMNS, ROOM_BESIDE_CARD];

const PURPLE = "#7b2cf0";
const PURPLE_LT = "#9450ff";
const PURPLE_DK = "#5d17c9";
const DOT = "#3f0a99";
const INK = "#111111";

/* The drawing is 228 by 272 units; one unit is 1/228 of the width it is given. */
const W = 228;
const H = 272;
const k = (n) => `calc(${n} * 100cqw / ${W})`;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* A jagged comic starburst: outer and inner points by turns, a little uneven. */
function burstPath(cx, cy, rx, ry, n, inner, seed, jitter) {
  const r = rng(seed);
  const points = [];
  for (let i = 0; i < n * 2; i++) {
    const outer = i % 2 === 0;
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2 + (r() - 0.5) * (Math.PI / n) * 0.45;
    const reach = outer ? 1 - r() * jitter : inner * (1 - r() * 0.03);
    points.push(`${(cx + Math.cos(a) * rx * reach).toFixed(1)},${(cy + Math.sin(a) * ry * reach).toFixed(1)}`);
  }
  return `M${points.join("L")}Z`;
}

/* The comic panel behind it: rays from the burst's centre, and a halftone
   screen at 45 degrees whose dots grow toward the bottom right corner. */
const PANEL = { x: 6, y: 34, w: 216, h: 196 };
const RAY_CENTRE = [114, 136];

function rays(count) {
  const [cx, cy] = RAY_CENTRE;
  const reach = Math.hypot(PANEL.w, PANEL.h) * 1.2;
  const out = [];
  for (let i = 0; i < count; i += 2) {
    const a1 = (i / count) * Math.PI * 2;
    const a2 = ((i + 1) / count) * Math.PI * 2;
    out.push(
      `M${cx},${cy}L${(cx + Math.cos(a1) * reach).toFixed(1)},${(cy + Math.sin(a1) * reach).toFixed(1)}` +
        `L${(cx + Math.cos(a2) * reach).toFixed(1)},${(cy + Math.sin(a2) * reach).toFixed(1)}Z`,
    );
  }
  return out.join("");
}

function halftone(step, ox, oy, reach) {
  const { x, y, w, h } = PANEL;
  const dots = [];
  for (let u = -w - h; u < w + h; u += step) {
    for (let v = -w - h; v < w + h; v += step) {
      const px = x + (u - v) * Math.SQRT1_2 + w / 2;
      const py = y + (u + v) * Math.SQRT1_2 + h / 2;
      if (px < x - 6 || px > x + w + 6 || py < y - 6 || py > y + h + 6) continue;
      const t = 1 - Math.hypot(px - ox, py - oy) / reach;
      if (t <= 0.02) continue;
      dots.push([px.toFixed(1), py.toFixed(1), (step * 0.5 * Math.min(1, t * 1.15)).toFixed(2)]);
    }
  }
  return dots;
}

const BURST = burstPath(114, 138, 105, 128, 20, 0.87, 11, 0.1);
const RAYS = rays(26);
const DOTS = halftone(8, PANEL.x + PANEL.w, PANEL.y + PANEL.h, 190);

function subscribe(onChange) {
  const queries = QUERIES.map((q) => window.matchMedia?.(q));
  queries.forEach((query) => query?.addEventListener?.("change", onChange));
  return () => queries.forEach((query) => query?.removeEventListener?.("change", onChange));
}
const matches = (q) => Boolean(window.matchMedia?.(q).matches);
/* the stacked page from 768px, or the two column page once there is room beside the card */
const roomNow = () => matches(PHONE_UP) && (!matches(TWO_COLUMNS) || matches(ROOM_BESIDE_CARD));

/**
 * The Try us on mobile burst (SCRUM-218, the product owner's placement B):
 * a comic starburst on a purple halftone panel holding a QR that opens the
 * phone app. It shows on the welcome page (/start and /sign-in) in windows
 * with room for it (see PHONE_UP above), and closes for the visit with its X. It
 * stands still, so reduced motion needs nothing of it.
 */
export function MobileQr({ className }) {
  return useInRouterContext() ? <WelcomeBurst className={className} /> : null;
}

function WelcomeBurst({ className }) {
  const { pathname } = useLocation();
  const room = useSyncExternalStore(subscribe, roomNow, () => false);
  const [closed, setClosed] = useState(false);
  if (closed || !room || !PAGES.has(pathname)) return null;

  return (
    <aside
      aria-label="Streetcar phone app"
      data-testid="mobile-qr"
      className={className}
      style={{ containerType: "inline-size" }}
    >
      <div className="relative w-full" style={{ height: k(H) }}>
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible">
          <defs>
            <clipPath id="mobile-qr-panel">
              <rect x={PANEL.x} y={PANEL.y} width={PANEL.w} height={PANEL.h} />
            </clipPath>
          </defs>
          <g clipPath="url(#mobile-qr-panel)">
            <rect x={PANEL.x} y={PANEL.y} width={PANEL.w} height={PANEL.h} fill={PURPLE} />
            <path d={RAYS} fill={PURPLE_LT} />
            {DOTS.map(([cx, cy, r]) => (
              <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} fill={DOT} fillOpacity={0.55} />
            ))}
          </g>
          <rect
            x={PANEL.x}
            y={PANEL.y}
            width={PANEL.w}
            height={PANEL.h}
            fill="none"
            stroke={INK}
            strokeWidth={3}
          />
          <path d={BURST} fill={INK} transform="translate(4,4)" />
          <path d={BURST} fill="#fff" stroke={INK} strokeWidth={3.2} />
        </svg>

        <p
          className="absolute inset-x-0 text-center font-bold uppercase"
          style={{ top: k(63), fontSize: k(9), lineHeight: 1, letterSpacing: "0.14em", color: PURPLE_DK }}
        >
          Phone app
        </p>
        <p
          className="absolute text-center font-black uppercase"
          style={{
            left: k(54),
            width: k(120),
            top: k(76),
            fontSize: k(17),
            lineHeight: 1,
            letterSpacing: "-0.02em",
            color: INK,
          }}
        >
          Try us on mobile.
        </p>
        <img
          src={mobileQr}
          alt="QR code that opens Streetcar on your phone"
          className="absolute max-w-none"
          style={{ left: k(58.5), top: k(108), width: k(111), height: k(111) }}
        />
        <p
          className="absolute inset-x-0 text-center font-medium"
          style={{ top: k(221), fontSize: k(9.5), lineHeight: 1, color: "#333" }}
        >
          Scan with your camera.
        </p>
        <button
          type="button"
          aria-label="Close"
          onClick={() => setClosed(true)}
          className="absolute grid place-items-center rounded-full bg-white outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          style={{ left: k(203), top: k(25), width: k(22), height: k(22), border: `${k(2.2)} solid ${INK}` }}
        >
          <svg aria-hidden viewBox="0 0 20 20" className="size-[70%]">
            <path d="M6.2 6.2L13.8 13.8M13.8 6.2L6.2 13.8" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
