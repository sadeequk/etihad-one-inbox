import { readImage, transcribeVoice } from '../llm/index.js';

/** Turn a voice note or image into text for the agent (speech-to-text or OCR), plus the raw extraction. */
export async function extractMediaText(kind: 'voice' | 'image', media: Buffer, mime: string) {
  if (kind === 'voice') {
    const v = await transcribeVoice(media, mime);
    let text = v.roman_urdu && v.roman_urdu !== v.transcript ? `${v.transcript}\n(Roman Urdu: ${v.roman_urdu})` : v.transcript;
    if (v.self_corrections?.length) text += `\n(Self-corrections heard: ${v.self_corrections.join('; ')})`;
    return { text, extraction: v as unknown };
  }
  const img = await readImage(media, mime);
  const fields = Object.entries(img)
    .filter(([k, v]) => !['extracted_text', 'english_summary', 'document_type'].includes(k) && v !== undefined && v !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');
  const text = `[${img.document_type}] ${img.extracted_text}${fields ? `\n(Fields read: ${fields})` : ''}`;
  return { text, extraction: img as unknown };
}

export function mimeForFile(name: string): string {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  return (
    {
      wav: 'audio/wav', mp3: 'audio/mp3', ogg: 'audio/ogg', opus: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac',
      flac: 'audio/flac', webm: 'audio/webm', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
      heic: 'image/heic',
    } as Record<string, string>
  )[ext] ?? 'application/octet-stream';
}
