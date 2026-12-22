import { useRef, useState } from 'react';

const MIME_TYPES = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4'];

function extensionFor(mime: string) {
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('mp4')) return 'm4a';
  return 'webm';
}

/** Records from the microphone and hands back the result as a File. */
export function useVoiceRecorder(onRecorded: (file: File) => void) {
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = MIME_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];

    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const mime = (rec.mimeType || 'audio/webm').split(';')[0];
      onRecorded(new File([new Blob(chunks, { type: mime })], `voice-note.${extensionFor(mime)}`, { type: mime }));
      setRecording(false);
    };

    rec.start();
    recorder.current = rec;
    setRecording(true);
  }

  const stop = () => recorder.current?.stop();

  return { recording, start, stop };
}
