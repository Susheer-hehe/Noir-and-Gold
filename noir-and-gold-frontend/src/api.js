export const base = "/api";
const sessionKey = "noir-and-gold.accessToken";
export function readSession() {
  try {
    return sessionStorage.getItem(sessionKey) || "";
  } catch {
    return "";
  }
}
export function saveSession(token) {
  try {
    if (token) sessionStorage.setItem(sessionKey, token);
    else sessionStorage.removeItem(sessionKey);
  } catch {
    // Browsers that block storage can still use the current in-memory session.
  }
}
export const zones = [
  "Grand Entrance / Portico",
  "Main Dining Vault",
  "Obsidian Cocktail Lounge",
  "Chef's VIP Vault",
  "Skyline Terrace",
];
export const money = (n) => "$" + Number(n || 0).toFixed(2);
export const label = (k) =>
  k
    .replace(/([A-Z])/g, " $1")
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
export const id = encodeURIComponent;
export const today = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
export function pastSlot({ date, time }, now = new Date()) {
  return Boolean(date && time && Date.parse(date + "T" + time + "+05:00") <= now.getTime());
}
export function dinnerSlot(now = new Date()) {
  const slot = { date: today(now), time: "19:30" };
  if (pastSlot(slot, now)) slot.date = today(new Date(now.getTime() + 86400000));
  return slot;
}
export function createClient(token, onExpiry) {
  return async (path, method = "GET", data, extra = {}) => {
    const headers = { ...extra },
      upload = data instanceof FormData;
    if (token) headers.Authorization = "Bearer " + token;
    if (data && !upload) headers["Content-Type"] = "application/json";
    let r;
    try {
      r = await fetch(base + "/" + path, {
        method,
        headers,
        body: upload ? data : JSON.stringify(data),
        signal: AbortSignal.timeout(16000),
      });
    } catch {
      throw Error(
        "Cannot reach the restaurant API. Check that PostgreSQL and NestJS are running on your computer. Check your history before resubmitting.",
      );
    }
    const json = await r.json().catch(() => ({}));
    if (r.status === 401 && token) onExpiry();
    if (!r.ok || !json.success)
      throw Error([json.message || "Request failed"].flat().join(" "));
    return json.data;
  };
}
