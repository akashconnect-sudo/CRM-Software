/**
 * Confirm dialog copy helpers — keep Bin / retention wording consistent.
 */

export function binDeleteConfirm({ count = 1, name } = {}) {
  const who = name ? `"${name}"` : count === 1 ? 'This customer' : `${count} customers`;
  return {
    title: count === 1 ? 'Move to Bin?' : `Move ${count} to Bin?`,
    body: `${who} will move to the Bin with related follow-ups and notes. Items stay in the Bin for 30 days, then are removed for good.`,
    confirmLabel: 'Move to Bin',
  };
}

export function mentionsBinAndRetention(text) {
  const s = String(text || '');
  return /bin/i.test(s) && /30\s*days?/i.test(s);
}
