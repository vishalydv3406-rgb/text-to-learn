// undefined is an ordinary route. null is an invalid public verification URL.
export function verificationId(path) {
  if (!/^\/verify(?:\/|$)/.test(path)) return undefined;
  const match = /^\/verify\/([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})\/?$/i.exec(path);
  return match ? match[1].toLowerCase() : null;
}
