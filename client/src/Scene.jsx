import React from "react";
const colors = [
  [
    "#fffaf1",
    "#ffdbac",
    "#ffad60",
    "#f6cb99",
    "#edaf78",
    "#dd8956",
    "#ba6041",
    "#873d30",
  ],
  [
    "#d6e8df",
    "#fff0c1",
    "#ffba64",
    "#a8c7ad",
    "#7fa798",
    "#487f77",
    "#235650",
    "#103b3b",
  ],
  [
    "#a8d6ef",
    "#ffedd7",
    "#ffae76",
    "#94bcdc",
    "#648fbd",
    "#406b9e",
    "#284778",
    "#172f56",
  ],
  [
    "#f6ccd2",
    "#ffdfa9",
    "#ff8464",
    "#e8a49f",
    "#ce8385",
    "#955478",
    "#673858",
    "#452844",
  ],
];
export default function Scene({ kind = 0, uid }) {
  const p = colors[kind],
    hero = !kind,
    w = hero ? 1440 : 420,
    h = hero ? 480 : 170;
  let seed = kind + 14;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sun = hero
    ? [1170, 173, 59]
    : [[0], [270, 66, 29], [145, 67, 26], [297, 60, 34]][kind];
  function ridge(layer) {
    let points = [],
      trees = [],
      noise = 0;
    for (let x = 0; x <= w; x += 2) {
      const u = x / w;
      noise = noise * 0.89 + (rand() - 0.5) * (hero ? 5 : 3);
      let y = hero
        ? 130 +
          layer * 52 +
          Math.min(u, 1 - u) * 660 +
          24 * Math.sin(x / 58 + layer * 4) +
          10 * Math.cos(x / 23 + layer) +
          noise
        : 77 +
          layer * 21 +
          Math.sin(x / 58 + layer * 2 + kind) * 21 +
          Math.cos(x / 26 + layer * 4) * 8 +
          noise;
      if (kind === 2 && layer >= 2)
        y = 112 + 14 * layer - 28 + (rand() - 0.5) * 2;
      if (kind === 3 && layer === 1)
        y = 27 + Math.abs(x - 183) * 0.69 + noise * 0.45;
      points.push(x + "," + y);
      if (layer >= 2 && kind !== 2 && rand() < 0.57) {
        const size = (hero ? 18 : 8) * (layer - 1) * (0.32 + rand() ** 3 * 1.6);
        trees.push(
          <use
            key={x}
            href={"#t" + uid}
            transform={
              "translate(" + x + " " + (y + 4) + ") scale(" + size / 100 + ")"
            }
          />,
        );
      }
    }
    return (
      <g key={layer} fill={p[layer + 3]}>
        <polygon
          points={"0," + h + " " + points.join(" ") + " " + w + "," + h}
        />
        {trees}
        {kind === 3 && layer === 1 && (
          <path
            fill="#ffe8d4"
            d="M132 61L183 25 231 60 206 51 209 59 184 46 168 57 169 48Z"
          />
        )}
      </g>
    );
  }
  return (
    <svg
      className="scene"
      viewBox={"0 0 " + w + " " + h}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={"s" + uid} x2="0" y2="1">
          <stop stopColor={p[0]} />
          <stop offset=".8" stopColor={p[1]} />
        </linearGradient>
        <filter id={"n" + uid}>
          <feTurbulence
            baseFrequency=".55"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <path
          id={"t" + uid}
          d="M0 -100L-7 -71 -4 -73 -12 -53 -7 -56 -17 -32 -10 -35 -21 -10 -4 -12 -3 0 3 0 4 -12 21 -10 10 -35 17 -32 7 -56 12 -53 4 -73 7 -71Z"
        />
      </defs>
      <rect width={w} height={h} fill={"url(#s" + uid + ")"} />
      <circle cx={sun[0]} cy={sun[1]} r={sun[2]} fill={p[2]} />
      {Array.from({ length: 16 }, (_, i) => (
        <ellipse
          key={i}
          cx={rand() * w}
          cy={h * (0.15 + rand() * 0.32)}
          rx={w * rand() * 0.09}
          ry={rand() * h * 0.012}
          fill="white"
          opacity=".36"
        />
      ))}
      {[0, 1, 2, 3, 4].map(ridge)}
      {kind === 2 && (
        <g>
          {Array.from({ length: 56 }, (_, i) => (
            <rect
              key={i}
              x={rand() * 420}
              y={115 + rand() * 55}
              width={rand() * 46}
              height="1"
              fill="#ffe2bc"
              opacity=".52"
            />
          ))}
          <path d="M267 129h55l-9 8h-37Z" fill={p[7]} />
          <path d="M293 64v61h-26ZM297 77v48h22Z" fill="#fff6de" />
        </g>
      )}
      {(hero
        ? [
            [247, 122, 1],
            [275, 106, 0.68],
            [222, 145, 0.56],
            [1240, 89, 0.8],
            [1268, 105, 0.52],
          ]
        : [
            [69, 44, 0.69],
            [91, 32, 0.45],
            [111, 51, 0.36],
          ]
      ).map(([x, y, s]) => (
        <path
          key={x}
          transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
          d="M-14 -5Q-4 -5 0 1Q5 -6 14 -6Q6 -3 0 5Q-4 -1 -14 -5"
          fill={hero ? "#79462e" : p[7]}
        />
      ))}
      <rect
        width={w}
        height={h}
        filter={"url(#n" + uid + ")"}
        opacity=".18"
        style={{ mixBlendMode: "multiply" }}
      />
    </svg>
  );
}
