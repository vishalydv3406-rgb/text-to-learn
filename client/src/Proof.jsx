import React, { useState, useEffect } from "react";
import "./tools.css";
export default function Proof({ id, c, api }) {
  const [proof, set] = useState(),
    [eligible, allow] = useState(false),
    [name, type] = useState(""),
    [status, say] = useState("Checking…");
  const path = "courses/" + c?.id + "/proof";
  async function load(method) {
    try {
      if (id) {
        const r = await fetch("/api/proofs/" + encodeURIComponent(id));
        if (!r.ok)
          throw Error(
            r.status === 404
              ? "Certificate not found or revoked."
              : "Verification unavailable. Please retry.",
          );
        set(await r.json());
      } else {
        const r = await api(
          path,
          method,
          method === "POST" ? { learner: name } : undefined,
        );
        if (method === "GET") {
          set(r.proof);
          allow(r.eligible);
        } else set(method === "POST" ? r : null);
      }
      say("");
    } catch (e) {
      say(e.message);
    }
  }
  useEffect(() => {
    load("GET");
  }, [id, c?.id]);
  const link = location.origin + "/verify/" + proof?.id;
  async function download() {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF("landscape");
    doc.setDrawColor(10, 90, 80);
    doc.rect(10, 10, 277, 190);
    doc.setFontSize(26);
    doc.text("Text to Learn", 148, 42, { align: "center" });
    doc.setFontSize(18);
    doc.text("Certificate of completion", 148, 63, { align: "center" });
    doc.setFontSize(15);
    doc.text(
      doc.splitTextToSize(proof.learner + " completed " + proof.title, 245),
      148,
      92,
      { align: "center" },
    );
    doc.setFontSize(11);
    doc.text(
      proof.issued.slice(0, 10) + " · " + proof.lessons + " lessons",
      148,
      156,
      { align: "center" },
    );
    doc.textWithLink(link, 48, 180, { url: link });
    doc.save("certificate.pdf");
  }
  return (
    <section className="credential">
      <small>TEXT TO LEARN / COURSE RECORD</small>
      <h2>{proof ? "Verified completion" : "Completion certificate"}</h2>
      {proof ? (
        <>
          <strong>{proof.learner}</strong>
          <h3>{proof.title}</h3>
          <p>
            {proof.lessons} lessons · {proof.issued.slice(0, 10)}
          </p>
          <p>
            Self-reported completion and all lesson quizzes correct. Name
            supplied by learner.
          </p>
          <a href={link}>{link}</a>
          <button onClick={download}>Download certificate</button>
          {!id && (
            <button
              onClick={() => {
                if (confirm("Invalidate this verification link?"))
                  load("DELETE");
              }}
            >
              Revoke link
            </button>
          )}
        </>
      ) : (
        !id && (
          <>
            <p>
              Mark every lesson complete and answer every lesson quiz correctly.
              Issuing creates a public verification link showing your chosen
              name, title and date. Only issue if comfortable sharing them.
            </p>
            <input
              placeholder="Certificate display name"
              maxLength={100}
              value={name}
              onChange={(e) => type(e.target.value)}
            />
            <button
              disabled={!eligible || !name.trim()}
              onClick={() => load("POST")}
            >
              Issue public certificate
            </button>
          </>
        )
      )}
      <p role="status">{status}</p>
    </section>
  );
}
