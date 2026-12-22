import { parse } from "dotenv";
import { readFileSync, existsSync } from "node:fs";
const e = existsSync(".env") ? parse(readFileSync(".env")) : {};
const checks = {
  GEMINI_API_KEY: !!e.GEMINI_API_KEY && !e.GEMINI_API_KEY.startsWith("your-"),
  MONGO_URI:
    /^mongodb\+srv:\/\/[^\s<>]+@[^/]+\/text_to_learn(?:\?|$)/.test(
      e.MONGO_URI,
    ) && !e.MONGO_URI.includes("your-cluster"),
  VITE_AUTH0_DOMAIN:
    /^[a-z0-9.-]+\.[a-z]+$/i.test(e.VITE_AUTH0_DOMAIN) &&
    !e.VITE_AUTH0_DOMAIN.startsWith("your-"),
  VITE_AUTH0_CLIENT_ID:
    !!e.VITE_AUTH0_CLIENT_ID && !e.VITE_AUTH0_CLIENT_ID.startsWith("your-"),
  AUTH0_ISSUER: e.AUTH0_ISSUER === "https://" + e.VITE_AUTH0_DOMAIN + "/",
  AUTH0_AUDIENCE:
    !!e.AUTH0_AUDIENCE && e.AUTH0_AUDIENCE === e.VITE_AUTH0_AUDIENCE,
  LOCAL_ONLY: e.LOCAL_ONLY === "true",
};
for (const [name, ok] of Object.entries(checks))
  console.log(name, ok ? "OK" : "Check SETUP.md");
if (!Object.values(checks).every(Boolean)) process.exitCode = 1;
