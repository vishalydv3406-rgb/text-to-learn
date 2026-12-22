import mongoose from "mongoose";
import { execFileSync } from "node:child_process";

// Some Windows networks resolve Atlas through the OS resolver but reject Node SRV queries.
function windowsRecords(host, type) {
  const records = execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "ConvertTo-Json -Compress -InputObject @(Resolve-DnsName -DnsOnly -Type " +
        type +
        " -Name " +
        host +
        " -ErrorAction Stop | Where-Object Type -eq " +
        type +
        ")",
    ],
    {
      windowsHide: true,
      encoding: "utf8",
      timeout: 12000,
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  return JSON.parse(records);
}
export function atlasSeedList(uri, resolve = windowsRecords) {
  const url = new URL(uri);
  if (
    url.protocol !== "mongodb+srv:" ||
    !/^[-a-z0-9]+(?:\.[-a-z0-9]+)+\.mongodb\.net$/i.test(url.hostname)
  )
    throw Error("Invalid Atlas host");
  const suffix = url.hostname.slice(url.hostname.indexOf("."));
  const hosts = resolve("_mongodb._tcp." + url.hostname, "SRV").map(
    ({ NameTarget, Port }) => {
      if (
        !/^[a-z0-9.-]+$/i.test(NameTarget) ||
        !NameTarget.endsWith(suffix) ||
        !Number.isInteger(Port) ||
        Port < 1 ||
        Port > 65535
      )
        throw Error("Invalid Atlas record");
      return NameTarget + ":" + Port;
    },
  );
  const txt = resolve(url.hostname, "TXT");
  if (!hosts.length || txt.length !== 1) throw Error("Missing Atlas records");
  const options = new URLSearchParams(txt[0].Strings.join(""));
  for (const key of options.keys())
    if (!["authSource", "replicaSet", "loadBalanced"].includes(key))
      throw Error("Unexpected Atlas option");
  for (const [k, v] of url.searchParams) options.set(k, v);
  options.set("tls", "true");
  return (
    "mongodb://" +
    url.username +
    ":" +
    url.password +
    "@" +
    hosts.join(",") +
    url.pathname +
    "?" +
    options
  );
}
export async function connectDatabase(uri) {
  try {
    await mongoose.connect(uri);
  } catch (err) {
    if (
      process.platform !== "win32" ||
      !["querySrv", "queryTxt"].includes(err.syscall) ||
      !["ECONNREFUSED", "ETIMEOUT"].includes(err.code)
    )
      throw err;
    await mongoose.connect(atlasSeedList(uri));
  }
}
