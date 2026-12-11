import fs from 'fs';

const files = [
  'src/constants/marketingContent.js',
  'src/pages/Landing.jsx',
  'src/pages/marketing/FeaturesPage.jsx',
  'src/pages/marketing/ModulesPage.jsx',
  'src/pages/marketing/PricingPage.jsx',
  'src/pages/marketing/FaqPage.jsx',
  'src/components/marketing/MarketingFooter.jsx',
];

const replacements = [
  ['Every lead, imported, manual, or integrated, lives in Lead Vault with status, owner, and history. No more competing spreadsheets.',
    'Imported, manual, or webhook leads all sit in Lead Vault with status, owner, and history. One list for the whole floor.'],
  ['Follow-up Radar ranks today, pending, and missed work so reps reconnect before deals go cold, without sticky-note chaos.',
    'Follow-up Radar lists today, pending, and missed work so reps call back before the deal cools off.'],
  ['Command Center and Insight Studio show intake, call volume, conversion, and rep load, so coaching happens from data, not guesswork.',
    'Command Center and Insight Studio show intake, call volume, conversion, and rep load so managers coach from the numbers.'],
  ['When one rep is on leave, callbacks slip, and revenue quietly walks away.',
    'When a rep is on leave, callbacks slip and deals stall.'],
  ['Sheets, inboxes, WhatsApp groups, and dialer apps each hold a different “truth.”',
    'Sheets, inboxes, WhatsApp groups, and dialer apps each hold a different version of the truth.'],
  ['Add manually, bulk import CSV/Excel, or connect intake webhooks, everything lands in Lead Vault.',
    'Add manually, import CSV/Excel, or connect intake webhooks. Everything lands in Lead Vault.'],
  ['Every enquiry, import, manual, or integrated, in one searchable vault.',
    'Every enquiry in one searchable vault: import, manual entry, or webhooks.'],
  ['Outbound calls and recordings tied to the lead, not a separate dialer log.',
    'Outbound calls and recordings sit on the lead, not in a separate dialer log.'],
  ['Indian sales teams that need one workspace for leads, IVR calls, follow-ups, team roles, and reports, not a separate dialer log and a separate spreadsheet.',
    'Indian sales teams that want leads, IVR calls, follow-ups, roles, and reports in one workspace instead of a dialer log plus a spreadsheet.'],
  ['One of several intake paths alongside manual entry and Excel import, not the whole product identity.',
    'One intake path next to manual entry and Excel import.'],
  ['Missed follow-up nudges, stale lead warnings, unassigned lead alerts, and follow-up reminders, configurable in Control Room.',
    'Missed follow-up nudges, stale lead warnings, unassigned lead alerts, and follow-up reminders. Turn them on in Control Room.'],
  ['One desk for leads, IVR calls, follow-ups, and reports, built for Indian sales floors',
    'One desk for leads, IVR calls, follow-ups, and reports. Built for Indian sales floors'],
  ['The CRM your floor actually opens , leads,', 'Leads,'],
  ['Full <strong>10-day trial</strong> , no card.', 'Full <strong>10-day trial</strong>. No card required.'],
  ['Command Center, today', 'Command Center today'],
  ['A focused toolkit, pipeline, calling, tasks, reports, and team controls, so the floor works from one desk.',
    'Pipeline, calling, tasks, reports, and team controls in one desk for the sales floor.'],
  ["period: '· no seat cap'", "period: ' (no seat cap)'"],
  ["period: ', no seat cap'", "period: ' (no seat cap)'"],
];

for (const rel of files) {
  const p = new URL(`../${rel}`, import.meta.url);
  let t = fs.readFileSync(p, 'utf8');
  // Normalize "word , word" left from em dash swaps
  t = t.replace(/(\S) , /g, '$1, ');
  t = t.replace(/ ,(\S)/g, ', $1');
  for (const [from, to] of replacements) {
    if (t.includes(from)) t = t.split(from).join(to);
  }
  fs.writeFileSync(p, t);
  console.log('cleaned', rel);
}
