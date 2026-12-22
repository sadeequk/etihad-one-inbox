import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { chat } from '../../llm/openai.js';
import { config } from '../../config.js';
import { systemPrompt } from '../prompt.js';
import { openaiTools, SUBMIT } from '../tool-schema.js';
import { MAX_STEPS } from '../types.js';
import type { AgentSession } from '../session.js';

export async function runOpenAiLoop(userTurn: string, session: AgentSession) {
  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt(config.today) },
    { role: 'user', content: userTurn },
  ];

  for (let step = 0; step < MAX_STEPS && !session.done; step++) {
    const lastStep = step === MAX_STEPS - 1;
    const res = await chat({
      messages,
      tools: openaiTools,
      tool_choice: lastStep ? { type: 'function', function: { name: SUBMIT } } : 'required',
    });

    const msg = res.choices[0]?.message;
    const calls = (msg?.tool_calls ?? []).filter((c) => c.type === 'function');
    if (!msg || calls.length === 0) {
      if (msg?.content) messages.push({ role: 'assistant', content: msg.content });
      messages.push({ role: 'user', content: 'Call submit_result to finish.' });
      continue;
    }
    messages.push({ role: 'assistant', content: msg.content ?? null, tool_calls: calls });

    for (const call of calls) {
      let response: Record<string, unknown> | null;
      try {
        response = await session.call(call.function.name, JSON.parse(call.function.arguments || '{}'));
      } catch {
        response = { error: 'Arguments were not valid JSON. Call the tool again with valid JSON.' };
      }
      if (session.done) break;
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(response) });
    }
  }
}
