// Visuels des affiches de mode : dessins SVG originaux, sans image externe, aux néons du thème.
// Labo Tactique : tableau tactique (terrain vu de haut, pions, courses en pointillés, formules) ;
// Arène : stade vitré de nuit (gradins, projecteurs, cage de verre, ballon lumineux et sa trajectoire) ;
// Ateliers : slalom entre les plots et cible dans la lucarne ; En ligne : globe et liaisons entre joueurs.
// Animations légères en CSS (pointillés qui avancent, halo) : coupées si le système demande de réduire les animations.
import { useId } from "react";

const uid = () => useId().replace(/[^A-Za-z0-9]/g, "");

export function LabPosterArt() {
  const id = uid();
  const g = s => `${id}-${s}`;
  // pions (x, y) d'un 2-2 contre un 1-2-1, terrain 400 × 240 ; annotations dans la bande toujours visible (y 50–200)
  const mine = [[70, 120], [130, 80], [130, 160], [205, 95], [205, 150]];
  const theirs = [[330, 120], [268, 120], [250, 70], [250, 172], [190, 120]];
  return (
    <svg className="poster-svg" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={g("bg")} cx="30%" cy="40%" r="80%"><stop offset="0" stopColor="#0b2a3a" /><stop offset=".55" stopColor="#061220" /><stop offset="1" stopColor="#04060d" /></radialGradient>
        <linearGradient id={g("turf")} x1="0" x2="1"><stop offset="0" stopColor="#063421" /><stop offset=".5" stopColor="#0a4a2e" /><stop offset="1" stopColor="#063421" /></linearGradient>
        <filter id={g("glow")} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
        <marker id={g("arrow")} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#b8ff00" /></marker>
      </defs>
      <rect width="400" height="240" fill={`url(#${g("bg")})`} />
      <g transform="translate(20 22)">
        <rect width="360" height="196" rx="10" fill={`url(#${g("turf")})`} opacity=".9" />
        {[1, 3, 5].map(i => <rect key={i} x={i * 40} width="40" height="196" fill="#ffffff" opacity=".025" />)}
        <g fill="none" stroke="#9ff8ff" strokeOpacity=".5" strokeWidth="1.4">
          <rect x="6" y="6" width="348" height="184" rx="6" />
          <path d="M180 6v184" /><circle cx="180" cy="98" r="26" />
          <rect x="6" y="56" width="42" height="84" /><rect x="312" y="56" width="42" height="84" />
        </g>
      </g>
      {/* courses (pointillés qui avancent) */}
      <g fill="none" stroke="#b8ff00" strokeWidth="2.2" strokeLinecap="round" className="pa-dash">
        <path d="M130 80C170 40 230 40 275 58" strokeDasharray="6 7" markerEnd={`url(#${g("arrow")})`} />
        <path d="M205 150C240 182 285 176 318 150" strokeDasharray="6 7" markerEnd={`url(#${g("arrow")})`} />
        <path d="M70 120C110 118 150 112 196 98" strokeDasharray="2 6" strokeOpacity=".7" />
      </g>
      {/* adversaires : croix magenta */}
      <g stroke="#ff00e5" strokeWidth="3" strokeLinecap="round">
        {theirs.map(([x, y], i) => <path key={i} d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} />)}
      </g>
      {/* mes pions : disques cyan lumineux */}
      <g>
        {mine.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="11" fill="#00f0ff" opacity=".35" filter={`url(#${g("glow")})`} className="pa-glow" /><circle cx={x} cy={y} r="7.5" fill="#00f0ff" /><circle cx={x} cy={y} r="7.5" fill="none" stroke="#fff" strokeOpacity=".7" /></g>)}
      </g>
      {/* ballon */}
      <circle cx="205" cy="95" r="4" fill="#fff" />
      {/* annotations scientifiques */}
      <g fill="#9ff8ff" fillOpacity=".55" fontFamily="'Barlow Condensed', 'Segoe UI', sans-serif" fontSize="11" fontWeight="600">
        <text x="34" y="62">xG = Σ p(but)</text>
        <text x="300" y="190">∂v / ∂t</text>
        <text x="292" y="62">2-2 ⟂ 1-2-1</text>
      </g>
      {/* hexagone (benzène) */}
      <g transform="translate(60 182)" fill="none" stroke="#ff00e5" strokeOpacity=".55" strokeWidth="1.5">
        <path d="M0-12 10.4-6v12L0 12-10.4 6v-12Z" /><circle r="5.5" />
      </g>
    </svg>
  );
}

export function ArenaPosterArt() {
  const id = uid();
  const g = s => `${id}-${s}`;
  const seats = [];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 26; i++) {
    const t = i / 25, x = 30 + t * 340, y = 74 + row * 9 + Math.sin(t * Math.PI) * -18;
    seats.push(<circle key={`${row}-${i}`} cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.1" fill={(row * 7 + i * 3) % 5 === 0 ? "#ff00e5" : (row + i) % 4 === 0 ? "#00f0ff" : "#c8d2ff"} opacity={0.35 + ((row * 13 + i * 7) % 10) / 25} />);
  }
  return (
    <svg className="poster-svg" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g("sky")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a0630" /><stop offset=".45" stopColor="#0d0820" /><stop offset="1" stopColor="#04050b" /></linearGradient>
        <linearGradient id={g("turf")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b5a34" /><stop offset="1" stopColor="#053a22" /></linearGradient>
        <linearGradient id={g("beam")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff6c8" stopOpacity=".55" /><stop offset="1" stopColor="#fff6c8" stopOpacity="0" /></linearGradient>
        <radialGradient id={g("ball")} cx="35%" cy="35%" r="70%"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#d9f6ff" /><stop offset="1" stopColor="#7fdfff" /></radialGradient>
        <filter id={g("glow")} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="5" /></filter>
      </defs>
      <rect width="400" height="240" fill={`url(#${g("sky")})`} />
      {/* projecteurs et faisceaux */}
      <g className="pa-glow">
        <path d="M58 18 20 150h110Z" fill={`url(#${g("beam")})`} opacity=".5" />
        <path d="M342 18 270 150h110Z" fill={`url(#${g("beam")})`} opacity=".5" />
      </g>
      <g fill="#fff6c8"><rect x="46" y="12" width="24" height="8" rx="2" /><rect x="330" y="12" width="24" height="8" rx="2" /></g>
      <g stroke="#3a3f66" strokeWidth="2"><path d="M58 20v52M342 20v52" /></g>
      {/* gradins */}
      <path d="M14 112C80 46 320 46 386 112v18H14Z" fill="#0a0d22" />
      <g>{seats}</g>
      {/* terrain en perspective */}
      <path d="M70 128h260l58 112H12Z" fill={`url(#${g("turf")})`} />
      <g fill="none" stroke="#e8fff6" strokeOpacity=".55" strokeWidth="1.4">
        <path d="M78 134h244l52 100H26Z" /><path d="M200 134v100" /><ellipse cx="200" cy="180" rx="34" ry="13" />
      </g>
      {/* cage de verre */}
      <g fill="none" stroke="#00f0ff" strokeWidth="1.6">
        <path d="M70 128 58 78M330 128l12-50" strokeOpacity=".6" />
        <path d="M58 78C120 64 280 64 342 78" strokeOpacity=".45" />
        <path d="M12 240 0 150M388 240l12-90" strokeOpacity=".5" />
      </g>
      <path d="M86 92 98 126M300 90l-10 34" stroke="#ffffff" strokeOpacity=".18" strokeWidth="6" strokeLinecap="round" />
      {/* trajectoire et ballon */}
      <path d="M120 214C170 150 230 140 262 160" fill="none" stroke="#ff00e5" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 9" className="pa-dash" />
      <g className="pa-ball">
        <circle cx="266" cy="162" r="13" fill="#00f0ff" opacity=".55" filter={`url(#${g("glow")})`} />
        <circle cx="266" cy="162" r="8.5" fill={`url(#${g("ball")})`} />
        <path d="M266 157.5l3.8 2.8-1.4 4.4h-4.8l-1.4-4.4Z" fill="#0a0d22" opacity=".8" />
      </g>
    </svg>
  );
}

export function TrainingPosterArt() {
  const id = uid();
  const g = s => `${id}-${s}`;
  const cones = [[70, 196], [122, 176], [170, 198], [216, 174]];
  return (
    <svg className="poster-svg" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g("bg")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#10240a" /><stop offset=".55" stopColor="#081018" /><stop offset="1" stopColor="#04060d" /></linearGradient>
        <linearGradient id={g("turf")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f5a34" /><stop offset="1" stopColor="#06351f" /></linearGradient>
        <pattern id={g("net")} width="11" height="11" patternUnits="userSpaceOnUse"><path d="M0 0H11M0 0V11" stroke="#fff" strokeOpacity=".22" strokeWidth="1" /></pattern>
        <radialGradient id={g("zone")}><stop offset="0" stopColor="#b8ff00" stopOpacity=".9" /><stop offset="1" stopColor="#b8ff00" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="400" height="240" fill={`url(#${g("bg")})`} />
      <path d="M0 150H400V240H0Z" fill={`url(#${g("turf")})`} />
      <path d="M0 172H400M250 150 214 240" stroke="#e8fff6" strokeOpacity=".35" strokeWidth="1.6" />
      {/* but et cible dans la lucarne */}
      <rect x="232" y="50" width="146" height="100" fill={`url(#${g("net")})`} />
      <path d="M232 152V50H378V152" fill="none" stroke="#f2f6ff" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="342" cy="82" r="36" fill={`url(#${g("zone")})`} opacity=".55" className="pa-glow" />
      <g fill="none" stroke="#b8ff00"><circle cx="342" cy="82" r="24" strokeWidth="2" opacity=".6" /><circle cx="342" cy="82" r="15" strokeWidth="2.6" /></g><circle cx="342" cy="82" r="5" fill="#b8ff00" />
      {/* slalom entre les plots, puis frappe enroulée */}
      <path d="M28 214C60 168 88 172 98 192S140 214 148 184 192 170 196 196" fill="none" stroke="#00f0ff" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="6 7" className="pa-dash" />
      <path d="M196 196C230 150 270 62 338 82" fill="none" stroke="#b8ff00" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 9" className="pa-dash" />
      {cones.map(([x, y], i) => <g key={i}><ellipse cx={x} cy={y + 2} rx="13" ry="4" fill="#000" opacity=".4" /><path d={`M${x - 9} ${y}L${x} ${y - 25}L${x + 9} ${y}Z`} fill="#ff8c1a" /><path d={`M${x - 5.6} ${y - 9.5}h11.2l-2-5.6h-7.2Z`} fill="#fff" opacity=".85" /></g>)}
      <circle cx="196" cy="196" r="9" fill="#fff" /><path d="M196 191.4l4.2 3-1.6 4.9h-5.2l-1.6-4.9Z" fill="#0a0d22" />
      <g fill="#d6ff7a" fillOpacity=".6" fontFamily="'Barlow Condensed', 'Segoe UI', sans-serif" fontSize="13" fontWeight="600"><text x="30" y="70">d = v₀·t·cos θ</text><text x="118" y="104">60 s</text></g>
    </svg>
  );
}

export function OnlinePosterArt() {
  const id = uid();
  const g = s => `${id}-${s}`;
  const nodes = [[72, 78, "#00f0ff"], [118, 176, "#b8ff00"], [330, 70, "#ff00e5"], [352, 164, "#00f0ff"], [214, 34, "#ffd700"], [262, 200, "#ff00e5"]];
  return (
    <svg className="poster-svg" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={g("bg")} cx="55%" cy="50%" r="75%"><stop offset="0" stopColor="#33260a" /><stop offset=".5" stopColor="#120f16" /><stop offset="1" stopColor="#04050b" /></radialGradient>
        <radialGradient id={g("globe")} cx="38%" cy="32%" r="75%"><stop offset="0" stopColor="#3c5cff" stopOpacity=".55" /><stop offset=".7" stopColor="#101a4a" stopOpacity=".9" /><stop offset="1" stopColor="#070b22" /></radialGradient>
        <filter id={g("glow")} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>
      <rect width="400" height="240" fill={`url(#${g("bg")})`} />
      {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={(i * 97) % 400} cy={(i * 53) % 240} r={0.7 + (i % 3) * 0.4} fill="#fff" opacity={0.12 + (i % 5) / 18} />)}
      <circle cx="214" cy="120" r="66" fill={`url(#${g("globe")})`} stroke="#ffd700" strokeOpacity=".75" strokeWidth="1.8" />
      <g fill="none" stroke="#ffd700" strokeOpacity=".38" strokeWidth="1.2"><ellipse cx="214" cy="120" rx="24" ry="66" /><ellipse cx="214" cy="120" rx="48" ry="66" /><path d="M148 120H280M156 90H272M156 150H272M214 54V186" /></g>
      <g fill="none" strokeWidth="2" strokeLinecap="round" strokeDasharray="5 7" className="pa-dash">
        <path d="M72 78C120 20 170 20 214 34" stroke="#00f0ff" /><path d="M118 176C150 90 260 40 330 70" stroke="#b8ff00" /><path d="M352 164C330 214 290 214 262 200" stroke="#ff00e5" /><path d="M118 176C190 230 230 220 262 200" stroke="#ffd700" />
      </g>
      {nodes.map(([x, y, c], i) => <g key={i}><circle cx={x} cy={y} r="12" fill={c} opacity=".5" filter={`url(#${g("glow")})`} className="pa-glow" /><circle cx={x} cy={y} r="6.5" fill={c} /><circle cx={x} cy={y} r="6.5" fill="none" stroke="#fff" strokeOpacity=".8" /></g>)}
    </svg>
  );
}

/** Décor du héros : tableau noir de labo (trajectoires, formules, molécules), très discret derrière la scène 3D. */
export function HeroBackdrop() {
  return (
    <svg className="hh-lines" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".2">
        <path d="M60 470C160 250 330 130 560 110" strokeDasharray="3 13" /><path d="M548 96 566 109 550 126" /><circle cx="180" cy="300" r="46" strokeDasharray="8 10" />
        <path d="M430 60l26 15v30l-26 15-26-15V75ZM482 90l26 15v30l-26 15-26-15M430 120v34" /><path d="M96 96h78M96 96v-56M96 96 60 128" /><path d="M96 92C110 40 124 40 134 66S158 92 174 58" />
      </g>
      <g fill="#fff" opacity=".24" fontFamily="'Barlow Condensed', 'Segoe UI', sans-serif" fontStyle="italic" fontWeight="600" fontSize="25"><text x="196" y="82">xG = Σ p(but)</text><text x="444" y="236">F = m·a</text><text x="60" y="208">E = ½mv²</text><text x="468" y="430">∂v/∂t</text><text x="70" y="548">H₂O · NaCl</text></g>
    </svg>
  );
}
