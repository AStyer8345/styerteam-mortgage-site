// COPY-RULES section 2. Match statements about decisions, leaving genuine
// service offers ("I can explain…") and borrower questions ("Can I…?") alone.
const speaker = /\b(?:I|we|Adam(?: Styer)?|(?:the|our) (?:Styer )?team)(?:'ll| (?:can|will|may|could))?(?: (?:also|typically|generally|often|usually|personally))? /gi;
const actions = [
  /^(?:approves?|den(?:y|ies)|waives?|adds? back)\b/i,
  /^qualif(?:y|ies) (?:you\b|them\b|.{0,32}\b(?:borrowers?|rentals?|income|clients?|buyers?)\b)/i,
  /^counts? (?:both\b|them\b|.{0,35}\b(?:pay|wages|income|distributions?|accounts?|earnings|balances?|deposits?|rent|assets?|benefits?|overtime|bonuses?)\b)/i,
  /^(?:decides?|determines?|allows?|accepts?|requires?|sets?|chooses?|grants?) (?:(?:the|your|a|an) )?(?:what|which|whether|how much|eligibility|approval|exceptions?|income|deductions?|expense (?:ratio|factor)|add-backs?|documents?|documentation)\b/i,
  /^uses? .{1,48} to qualify\b/i,
];

export function decisionClaims(text) {
  const copy = text.replace(/&(?:rsquo|apos|#39|#x27);|’/gi, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const hits = [];
  for (const match of copy.matchAll(speaker)) {
    if (/\b(?:can|do|will|could|should|would|may|when|if) $/i.test(copy.slice(0, match.index))) continue;
    const sentence = copy.slice(match.index, match.index + 320).split(/[.!?](?:\s|$)/, 1)[0];
    const action = sentence.slice(match[0].length);
    if (actions.some(re => re.test(action))) hits.push(sentence.trim());
  }
  return hits;
}
