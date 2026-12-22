import React from "react";
import "./guide.css";

const colors = {
  teal: "#53d3bb",
  gold: "#ffce6b",
  coral: "#ff896b",
  white: "#f7fcff",
  blue: "#80b7ff",
};
const bound = (n, max) => Math.max(0, Math.min(max, n));
function Shape({ shape }) {
  const { type, color } = shape,
    x = bound(shape.x, 600),
    y = bound(shape.y, 320),
    a = bound(shape.a, 600),
    b = bound(shape.b, 320),
    ink = colors[color];
  if (type === "box")
    return <rect x={x} y={y} width={a} height={b} rx="5" fill={ink} />;
  if (type === "dot" || type === "ellipse")
    return (
      <ellipse cx={x} cy={y} rx={a} ry={type === "dot" ? a : b} fill={ink} />
    );
  return (
    <g>
      <line
        x1={x}
        y1={y}
        x2={a}
        y2={b}
        stroke={ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {type === "arrow" && (
        <path
          transform={`translate(${a} ${b}) rotate(${(Math.atan2(b - y, a - x) * 180) / Math.PI})`}
          d="M0 0 L-13 -6 L-13 6 Z"
          fill={ink}
        />
      )}
    </g>
  );
}
export default function VisualGuide({ guide: g }) {
  return (
    <section className="vg" aria-label="Visual guide">
      <div>
        <span className="vg-tag">Illustrated lesson</span>
        <h2>{g.focus}</h2>
        <p>{g.introduction}</p>
      </div>
      <figure>
        <svg
          className="vg-picture"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 600 320"
          role="img"
          aria-label={g.picture.caption}
        >
          <rect width="600" height="320" fill="#102338" />
          {g.picture.shapes.map((shape, i) => (
            <Shape key={i} shape={shape} />
          ))}
          {g.picture.labels.map(({ x, y, text }, i) => {
            const pad = 6 * text.length + 10;
            return (
              <text
                key={i}
                x={Math.max(pad, Math.min(600 - pad, x))}
                y={Math.max(20, Math.min(310, y))}
                textAnchor="middle"
                fontSize="16"
                fontFamily="Arial,sans-serif"
                fill="white"
                stroke="#102338"
                strokeWidth="4"
                paintOrder="stroke"
              >
                {text}
              </text>
            );
          })}
        </svg>
        <figcaption>AI illustration · {g.picture.caption}</figcaption>
      </figure>
      <div className="vg-map">
        <span className="vg-tag">Concept map</span>
        <strong>{g.focus}</strong>
        <div>
          {g.concepts.map((x, i) => (
            <b key={i}>{x.title}</b>
          ))}
        </div>
      </div>
      {g.concepts.map((x, i) => (
        <div key={i}>
          <h3>{x.title}</h3>
          <p>{x.detail}</p>
        </div>
      ))}
      <div>
        <span className="vg-tag">Decision flowchart</span>
        <h2>Step by step</h2>
      </div>
      {g.steps.map((x, i) => (
        <div className="vg-step" key={i}>
          <b>
            {i + 1}. {x.title}
          </b>
          <p>{x.detail}</p>
          <span aria-hidden="true">↓</span>
        </div>
      ))}
      <div className="vg-fork">
        <strong>{g.decision.question}</strong>
        <div>
          {["yes", "no"].map((k) => (
            <div key={k}>
              <b>{k === "yes" ? "Yes" : "No"}</b>
              <p>{g.decision[k]}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="vg-problem">
        <span className="vg-tag">Worked example</span>
        <p>{g.example}</p>
      </div>
      <div>
        <h3>Solution</h3>
        <p>{g.solution}</p>
      </div>
      <div className="vg-problem">
        <b>Common mistake</b>
        <p>{g.pitfall}</p>
      </div>
    </section>
  );
}
