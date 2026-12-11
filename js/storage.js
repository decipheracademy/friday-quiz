// Saves results to the Google Sheet (Apps Script), with an offline queue so nothing is lost.
const CFG = window.FQ_CONFIG;
const QUEUE_KEY = `${CFG.QUIZ_ID}_queue`;
const safe = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};
export async function saveResult(record) {
  const q = safe.get(QUEUE_KEY, []);
  q.push(record);
  safe.set(QUEUE_KEY, q);
  return flush();
}
// Sends everything waiting. Returns "sent", "queued" (no sheet link) or "offline".
let busy = null;
export function flush() {
  if (busy) return busy.then(() => flush());
  busy = (async () => {
    const queue = safe.get(QUEUE_KEY, []);
    if (!queue.length) return "sent";
    if (!CFG.SHEETS_URL) return "queued";
    if (!navigator.onLine) return "offline";
    const remaining = [];
    for (const rec of queue) {
      try {
        await fetch(CFG.SHEETS_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(rec) });
      } catch { remaining.push(rec); }
    }
    // keep anything that arrived while sending
    const now = safe.get(QUEUE_KEY, []);
    safe.set(QUEUE_KEY, remaining.concat(now.slice(queue.length)));
    return remaining.length ? "offline" : "sent";
  })();
  return busy.finally(() => { busy = null; });
}
window.addEventListener("online", () => flush());
