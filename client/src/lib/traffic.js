export function trackTraffic(kind, path) {
  // No IDs, IP addresses, search terms, cookies or referrers are collected.
  // Respect the browser's Do Not Track / Global Privacy Control preference.
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  fetch('/api/analytics/events', {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
    headers: { 'Content-Type': 'application/json', 'X-Traffic-Event': '1' },
    body: JSON.stringify({ kind, path }),
  }).catch(() => {}); // Analytics must never interrupt browsing.
}
