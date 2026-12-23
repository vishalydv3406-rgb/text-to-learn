import React, { useRef, useState, useEffect } from "react";
import "./tools.css";
function draw(canvas, scene, t, angle, tilt, scale, progress) {
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(480, 210, 10, 480, 210, 570);
  gradient.addColorStop(0, "#174d53");
  gradient.addColorStop(1, "#06182e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 960, 600);
  const nodes = [],
    edges = [];
  const mode = scene.visual;
  function point(x, y, z, r = 5, color = "#7ae7ce") {
    const a = x * Math.cos(angle) - z * Math.sin(angle),
      b = z * Math.cos(angle) + x * Math.sin(angle);
    const h = y * Math.cos(tilt) - b * Math.sin(tilt),
      depth = b * Math.cos(tilt) + y * Math.sin(tilt);
    const f = 800 / (900 - depth);
    const v = { x: 480 + a * f, y: 230 + h * f, z: depth, r: r * f, color };
    nodes.push(v);
    return v;
  }
  function line(a, b) {
    edges.push([a, b]);
  }
  if (mode === "wave") {
    for (let x = -13; x <= 13; x++)
      for (let z = -6; z <= 6; z++)
        point(
          x * 24,
          Math.sin(x * 0.54 + z * 0.38 - t * 2) * 42 * scale,
          z * 26,
          5,
          z % 2 ? "#6dc3ef" : "#77f1cc",
        );
  } else if (mode === "orbit") {
    point(0, 0, 0, 36, "#ffc96b");
    for (let j = 1; j <= 3; j++) {
      const r = 85 * j,
        theta = (t * 1.4 * scale) / Math.pow(j, 1.5);
      for (let k = 0; k < 120; k++)
        point(
          r * Math.sin((k * Math.PI) / 60),
          0,
          r * Math.cos((k * Math.PI) / 60),
          1.4,
          "#67a6ab",
        );
      point(
        r * Math.sin(theta),
        0,
        r * Math.cos(theta),
        12 + j * 3,
        j === 2 ? "#ff9264" : "#7fdcf8",
      );
    }
  } else if (mode === "pendulum") {
    for (let i = -4; i <= 4; i++) {
      const length = 155 + 10 * i,
        alpha = 0.65 * Math.sin(t * Math.sqrt(981 / (length * scale)));
      const a = point(i * 59, -95, i * 12),
        b = point(
          i * 59,
          Math.cos(alpha) * length - 95,
          i * 12 + length * Math.sin(alpha),
          15,
          "#ffaf72",
        );
      line(a, b);
    }
  } else {
    let last = [];
    for (let i = -1; i <= 1; i++) {
      const group = [];
      for (let j = 0; j < 5; j++) {
        const v = point(
          i * 215,
          Math.sin(j * 1.256 + t * 0.35) * 107,
          Math.cos(j * 1.256 + t * 0.35) * 107,
          11 + 6 * Math.sin(t * 3 * scale - i * 2),
          i === 0 ? "#ffb86c" : "#73e2de",
        );
        group.push(v);
        last.forEach((u) => line(u, v));
      }
      last = group;
    }
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#a2f4eb60";
  for (const [a, b] of edges) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (const n of nodes.sort((a, b) => a.z - b.z)) {
    const g = ctx.createRadialGradient(
      n.x - n.r * 0.3,
      n.y - n.r * 0.3,
      0,
      n.x,
      n.y,
      n.r,
    );
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.38, n.color);
    g.addColorStop(1, n.color + "55");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#071d30";
  ctx.fillRect(0, 405, 960, 195);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe4b6";
  ctx.font = "bold 32px system-ui";
  ctx.fillText(scene.heading, 480, 49, 890);
  ctx.font = "bold 20px system-ui";
  ctx.fillStyle = "#7ae7ce";
  scene.labels.forEach((s, i) => ctx.fillText(s, 160 + i * 320, 443, 284));
  ctx.font = "24px system-ui";
  ctx.fillStyle = "white";
  let lines = [""];
  for (const word of scene.caption.split(/\s+/)) {
    const s = lines.at(-1) + " " + word;
    if (ctx.measureText(s).width > 884 && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = s;
  }
  lines.forEach((s, i) =>
    ctx.fillText(
      s,
      480,
      484 + i * Math.min(30, 94 / Math.max(1, lines.length - 1)),
      880,
    ),
  );
  ctx.fillStyle = "#ffad76";
  ctx.fillRect(0, 593, 960 * progress, 7);
}
export default function Theater({ item, api, c, index }) {
  const canvas = useRef(),
    angle = useRef(0.2),
    tilt = useRef(0.49),
    rec = useRef(),
    url = useRef(),
    time = useRef(0);
  const [scenes, set] = useState(
    item.film?.scenes || [
      {
        heading: item.title,
        visual: "network",
        caption: item.objectives?.[0] || item.title,
        labels: [
          item.topics?.[0] || "Input",
          item.topics?.[1] || "Process",
          "Output",
        ],
      },
    ],
  );
  const [n, select] = useState(0),
    [scale, adjust] = useState(1),
    [play, start] = useState(true),
    [recording, capture] = useState(false),
    [movie, show] = useState(""),
    [status, say] = useState(""),
    [busy, wait] = useState(false);
  useEffect(
    () => () => {
      if (rec.current?.state === "recording") {
        rec.current.onstop = null;
        rec.current.stop();
        rec.current.stream.getTracks().forEach((x) => x.stop());
      }
      if (url.current) URL.revokeObjectURL(url.current);
    },
    [],
  );
  useEffect(() => {
    let id,
      last = performance.now();
    function frame(now) {
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      if (play || recording) time.current += dt;
      const i = recording
        ? Math.max(0, Math.min(scenes.length - 1, Math.floor(time.current / 6)))
        : n;
      draw(
        canvas.current,
        scenes[i],
        time.current,
        angle.current + time.current * 0.16,
        tilt.current,
        scale,
        recording
          ? time.current / (6 * scenes.length)
          : (i + 1) / scenes.length,
      );
      if (recording && time.current >= 6 * scenes.length) {
        if (rec.current.state === "recording") rec.current.stop();
        return;
      }
      id = requestAnimationFrame(frame);
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [scenes, n, scale, play, recording]);
  function record() {
    try {
      const stream = canvas.current.captureStream(24),
        recorder = new MediaRecorder(stream),
        chunks = [];
      rec.current = recorder;
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((x) => x.stop());
        capture(false);
        if (url.current) URL.revokeObjectURL(url.current);
        url.current = URL.createObjectURL(
          new Blob(chunks, { type: recorder.mimeType }),
        );
        show(url.current);
      };
      time.current = 0;
      recorder.start();
      capture(true);
    } catch {
      say(
        "Recording unavailable in this browser. Try a recent Chrome or Edge browser.",
      );
    }
  }
  async function generate() {
    wait(true);
    say("");
    try {
      const r = await api("courses/" + c.id + "/film", "POST", { index });
      set(r.scenes);
      select(0);
      time.current = 0;
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  const scene = scenes[n];
  return (
    <div className="work">
      <h3>3D simulation & lesson video</h3>
      <p>
        Drag to rotate. The models illustrate patterns and analogies. Generate a
        Gemini storyboard to animate the lesson.
      </p>
      <canvas
        ref={canvas}
        width="960"
        height="600"
        aria-label={scene.heading}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.buttons) {
            angle.current += e.movementX * 0.012;
            tilt.current = Math.max(
              -1.4,
              Math.min(1.4, tilt.current + e.movementY * 0.01),
            );
          }
        }}
      />
      <div className="actions">
        <button disabled={busy || recording || !item.text} onClick={generate}>
          {busy ? "Writing scenes…" : "Generate AI scenes"}
        </button>
        <button disabled={recording} onClick={() => start(!play)}>
          {play ? "Pause" : "Play"}
        </button>
        <select
          disabled={recording}
          aria-label="Simulation"
          value={scene.visual}
          onChange={(e) =>
            set(
              scenes.map((s, i) =>
                i === n ? { ...s, visual: e.target.value } : s,
              ),
            )
          }
        >
          {["orbit", "network", "pendulum", "wave"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <label>
          {
            {
              wave: "Amplitude",
              network: "Pulse rate",
              orbit: "Orbital speed",
              pendulum: "Period scale",
            }[scene.visual]
          }{" "}
          <input
            type="range"
            min=".4"
            max="1.8"
            step=".1"
            value={scale}
            onChange={(e) => adjust(+e.target.value)}
          />
          {scale}×
        </label>
      </div>
      {scenes.map((s, i) => (
        <button
          key={i}
          disabled={recording}
          aria-pressed={n === i}
          onClick={() => select(i)}
        >
          {i + 1} · {s.heading}
        </button>
      ))}
      <p>{scene.caption}</p>
      <button disabled={recording || busy} onClick={record}>
        {recording
          ? "Recording… keep this tab visible"
          : "Record captioned video · " + scenes.length * 6 + "s"}
      </button>
      {movie && (
        <>
          <video controls src={movie} />
          <a
            href={movie}
            download={
              "lesson." +
              (rec.current?.mimeType.includes("mp4") ? "mp4" : "webm")
            }
          >
            Download lesson video
          </a>
        </>
      )}
      <span role="status">
        {!item.text ? "Prepare this lesson first." : status}
      </span>
    </div>
  );
}
