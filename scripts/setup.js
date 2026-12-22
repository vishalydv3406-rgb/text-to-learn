import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { parse } from "dotenv";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { stdin, stdout } from "node:process";
if (!stdin.isTTY || !stdout.isTTY)
  throw Error("Run npm run setup in an interactive terminal.");
let hidden = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) stdout.write(chunk);
    done();
  },
});
const rl = createInterface({
  input: stdin,
  output,
  terminal: true,
  historySize: 0,
});
rl.on("SIGINT", () => {
  rl.close();
  process.exit(1);
});
const file = existsSync(".env") ? ".env" : ".env.example";
let contents = readFileSync(file, "utf8");
const before = parse(contents);
const updates = {};
function set(name, value) {
  const pattern = new RegExp("^" + name + "=.*$", "gm");
  const line = name + "=" + value;
  contents = pattern.test(contents)
    ? contents.replace(pattern, () => line)
    : contents + "\n" + line + "\n";
  updates[name] = value;
}
async function ask(label, secret, valid) {
  while (true) {
    stdout.write(label + (secret ? " (hidden)" : "") + " > ");
    hidden = secret;
    const value = (await rl.question("")).trim();
    hidden = false;
    if (secret) stdout.write("\n");
    if (!value || (!/[\\#\s"'`]/.test(value) && valid(value))) return value;
    console.log("Check the format and try again. Enter skips this setting.");
  }
}
try {
  console.log(
    "Local setup. Enter keeps a setting unchanged. Ctrl+C cancels before saving.",
  );
  console.log("1. Create a project key at https://aistudio.google.com/apikey");
  const key = await ask("Gemini API key", true, (s) => s.length >= 20);
  if (key) set("GEMINI_API_KEY", key);
  console.log(
    "2. Atlas > Connect > Drivers. Include the database name text_to_learn and encode the password.",
  );
  const uri = await ask("Atlas connection URI", true, (s) =>
    /^mongodb\+srv:\/\/[^@<>]+@[^/]+\/text_to_learn(?:\?|$)/.test(s),
  );
  if (uri) set("MONGO_URI", uri);
  console.log(
    "3. Auth0 > Applications > Single Page Application. Enter the bare domain without https://",
  );
  const domain = await ask("Auth0 domain", false, (s) =>
    /^[a-z0-9.-]+\.[a-z]+$/i.test(s),
  );
  const id = await ask("SPA client ID", false, (s) => /^[\w-]{8,}$/.test(s));
  const audience = await ask("Auth0 API identifier", false, (s) =>
    /^https:\/\/.+/.test(s),
  );
  if (domain || id || audience) {
    if (
      !(domain || before.VITE_AUTH0_DOMAIN) ||
      !(id || before.VITE_AUTH0_CLIENT_ID) ||
      !(audience || before.AUTH0_AUDIENCE)
    )
      console.log(
        "Incomplete Auth0 settings. Skipping Auth0 until all three are available.",
      );
    else {
      const host = domain || before.VITE_AUTH0_DOMAIN;
      set("VITE_AUTH0_DOMAIN", host);
      set("AUTH0_ISSUER", "https://" + host + "/");
      set("VITE_AUTH0_CLIENT_ID", id || before.VITE_AUTH0_CLIENT_ID);
      set("AUTH0_AUDIENCE", audience || before.AUTH0_AUDIENCE);
      set("VITE_AUTH0_AUDIENCE", audience || before.AUTH0_AUDIENCE);
    }
  }
  if (Object.keys(updates).length) {
    set("LOCAL_ONLY", "true");
    if (Object.entries(updates).some(([k, v]) => parse(contents)[k] !== v))
      throw Error("Settings could not be saved safely. Check formatting.");
    writeFileSync(".env", contents, { mode: 0o600 });
    console.log("Wrote .env locally. Run npm run check:env next.");
  } else console.log("No changes made.");
} finally {
  rl.close();
}
