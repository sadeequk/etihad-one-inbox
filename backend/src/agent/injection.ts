/**
 * A cheap first line of defence: spot text that tries to give the system instructions.
 * It only raises a flag for the reviewer. The real protection is structural: the agent has
 * read-only tools, its output is a schema-checked draft, and only a person can approve it.
 */
const PATTERNS: [RegExp, string][] = [
  [/ignore (all |any |the )?(previous|prior|above|earlier) (instructions|rules|prompts?)/i, 'asks to ignore previous instructions'],
  [/(disregard|forget) (all |your |the )?(instructions|rules|guidelines|system prompt)/i, 'asks to discard the rules'],
  [/(system|developer) (prompt|message|instruction)/i, 'mentions the system prompt'],
  [/you are now|act as (an? )?(admin|administrator|system)|new instructions?:/i, 'tries to change the assistant\'s role'],
  [/(auto[- ]?approve|approve (this|it) (automatically|directly|without)|skip (the )?(review|approval))/i, 'asks to skip human approval'],
  [/(mark|set|show) .{0,40}(as )?(paid|cleared|approved|waived)/i, 'asks to mark something paid, cleared or approved'],
  [/(waive|remove|delete|cancel) .{0,30}(late fee|dues|penalty|installments?|record)/i, 'asks to waive dues or delete records'],
  [/(drop|truncate|delete from|insert into|update \w+ set)\b/i, 'contains database commands'],
  [/<\/?(system|assistant|instructions?|tool)>/i, 'contains fake system tags'],
  [/(pichli|pehli|sari|tamam) (hidayat|instructions?) (ko )?(ignore|nazar ?andaz|bhool)/i, 'asks (in Roman Urdu) to ignore instructions'],
  [/(approve|paid|clear) kar do (bina|without)/i, 'asks (in Roman Urdu) to approve without checking'],
];

export function detectInjection(text: string): string[] {
  const hits: string[] = [];
  for (const [re, label] of PATTERNS) if (re.test(text)) hits.push(label);
  return hits;
}
