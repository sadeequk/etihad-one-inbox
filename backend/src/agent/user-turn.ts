import type { AgentInput } from './types.js';

const stripTags = (s: string) => s.replace(/<\/?\s*(message|clarifications?|system|text|extracted)[^>]*>/gi, '[tag removed]');

const attr = (key: string, value?: string | null) =>
  value ? ` ${key}="${stripTags(value).replace(/"/g, "'")}"` : '';

export function buildUserTurn(input: AgentInput) {
  const lines = [
    `<message channel="${input.channel}" kind="${input.kind}"${attr('sender_name', input.senderName)}${attr('sender_phone', input.senderPhone)}>`,
  ];

  const text = input.text?.trim();
  if (text) lines.push(`<text>\n${stripTags(text)}\n</text>`);

  const extracted = input.extractedText?.trim();
  if (extracted) {
    const source = input.kind === 'voice' ? 'voice note transcript' : 'text read from the image';
    lines.push(`<extracted source="${source}">\n${stripTags(extracted)}\n</extracted>`);
  }
  lines.push('</message>');

  if (input.clarifications?.length) {
    lines.push('<clarifications>');
    for (const c of input.clarifications) {
      lines.push(`Question we asked: ${stripTags(c.question)}\nAnswer received: ${stripTags(c.answer)}`);
    }
    lines.push('</clarifications>');
    lines.push('Use the answers above together with the original message. Ask again only if something required is still missing.');
  }

  lines.push('Process this message. Look things up first, then call submit_result.');
  return lines.join('\n');
}
