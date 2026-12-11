/**
 * In-memory capture for mocked mail (jsonTransport).
 * Import in tests after sending to assert subject/body without real SMTP.
 */
const sent = [];

export function captureMailMessage(info) {
  const raw = typeof info?.message === 'string' ? info.message : JSON.stringify(info || {});
  let parsed = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = { raw };
  }
  sent.push({ at: new Date().toISOString(), ...parsed, messageId: info?.messageId });
  return parsed;
}

export function getSentMail() {
  return [...sent];
}

export function clearSentMail() {
  sent.length = 0;
}

export function findMailBySubject(partial) {
  const needle = String(partial || '').toLowerCase();
  return sent.filter((m) =>
    String(m.subject || '')
      .toLowerCase()
      .includes(needle)
  );
}
