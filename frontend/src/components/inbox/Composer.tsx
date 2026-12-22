'use client';

import { useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { CHANNELS } from '@/lib/labels';
import type { Sample } from '@/lib/samples';
import type { Message } from '@/lib/types';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { Button, Card, Input, KindIcon, Select, Textarea } from '@/components/ui';
import { SamplePicker } from './SamplePicker';

const EMPTY = { channel: 'whatsapp', senderName: '', senderPhone: '', text: '' };

export function Composer({ onSent }: { onSent: (m: Message) => void }) {
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const recorder = useVoiceRecorder(setFile);

  const update = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));

  async function loadSample(s: Sample) {
    setForm({ channel: s.channel, senderName: s.sender_name ?? '', senderPhone: s.sender_phone ?? '', text: s.text ?? '' });
    setFile(null);
    if (!s.file) return;
    const blob = await fetch(s.file).then((r) => r.blob());
    setFile(new File([blob], s.file.split('/').pop()!, { type: blob.type }));
  }

  async function toggleRecording() {
    if (recorder.recording) return recorder.stop();
    setError('');
    try {
      await recorder.start();
    } catch {
      setError('Microphone not available. You can upload an audio file instead.');
    }
  }

  async function send() {
    setSending(true);
    setError('');
    try {
      const body = new FormData();
      body.set('channel', form.channel);
      if (form.senderName) body.set('sender_name', form.senderName);
      if (form.senderPhone) body.set('sender_phone', form.senderPhone);
      if (form.text.trim()) body.set('text', form.text.trim());
      if (file) body.set('file', file);
      const msg = await api<Message>('messages', { method: 'POST', body });
      setForm(EMPTY);
      setFile(null);
      onSent(msg);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  const fileKind = file?.type.startsWith('image/') ? 'image' : 'voice';
  const canSend = !recorder.recording && (form.text.trim() !== '' || file !== null);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">New incoming message</h2>
          <p className="text-xs text-slate-500">Paste text, attach a photo, or record a voice note.</p>
        </div>
        <SamplePicker onPick={(s) => void loadSample(s)} />
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Select value={form.channel} onChange={(e) => update({ channel: e.target.value })} aria-label="Channel">
          {Object.entries(CHANNELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </Select>
        <Input placeholder="Sender name (optional)" value={form.senderName} onChange={(e) => update({ senderName: e.target.value })} />
        <Input placeholder="Sender phone (optional)" value={form.senderPhone} onChange={(e) => update({ senderPhone: e.target.value })} />
      </div>
      <Textarea
        dir="auto"
        className="urdu mt-2 min-h-28 resize-y"
        placeholder="WhatsApp message, SMS or email in English, Urdu or Roman Urdu…"
        value={form.text}
        onChange={(e) => update({ text: e.target.value })}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input ref={fileInput} type="file" accept="audio/*,image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <Button type="button" onClick={() => fileInput.current?.click()}>
          <KindIcon kind="image" /> Attach
        </Button>
        <Button type="button" variant={recorder.recording ? 'danger' : 'secondary'} onClick={toggleRecording}>
          <KindIcon kind="voice" />
          {recorder.recording ? (
            <>
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> Stop
            </>
          ) : (
            'Record'
          )}
        </Button>
        {file && (
          <span className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800 ring-1 ring-emerald-200">
            <KindIcon kind={fileKind} className="h-3.5 w-3.5" />
            <span className="max-w-48 truncate">{file.name}</span>
            <button className="text-emerald-600 hover:text-emerald-900" onClick={() => setFile(null)} aria-label="Remove attachment">
              ✕
            </button>
          </span>
        )}
        <div className="ml-auto flex items-center gap-3">
          {error && <span className="text-sm text-red-600">{error}</span>}
          <Button variant="primary" onClick={send} loading={sending} disabled={!canSend}>
            Send to inbox
          </Button>
        </div>
      </div>
    </Card>
  );
}
