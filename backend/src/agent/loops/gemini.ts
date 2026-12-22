import { FunctionCallingConfigMode, type Content, type FunctionCall, type Part } from '@google/genai';
import { generate } from '../../llm/gemini.js';
import { config } from '../../config.js';
import { systemPrompt } from '../prompt.js';
import { geminiTools, SUBMIT } from '../tool-schema.js';
import { MAX_STEPS } from '../types.js';
import type { AgentSession } from '../session.js';

export async function runGeminiLoop(userTurn: string, session: AgentSession) {
  const contents: Content[] = [{ role: 'user', parts: [{ text: userTurn }] }];

  for (let step = 0; step < MAX_STEPS && !session.done; step++) {
    const lastStep = step === MAX_STEPS - 1;
    const res = await generate({
      contents,
      config: {
        systemInstruction: systemPrompt(config.today),
        tools: [{ functionDeclarations: geminiTools }],
        toolConfig: {
          functionCallingConfig: {
            mode: FunctionCallingConfigMode.ANY,
            ...(lastStep ? { allowedFunctionNames: [SUBMIT] } : {}),
          },
        },
      },
    });

    const turn = res.candidates?.[0]?.content;
    const calls: FunctionCall[] = res.functionCalls ?? [];
    if (!turn || calls.length === 0) {
      if (turn) contents.push(turn);
      contents.push({ role: 'user', parts: [{ text: 'Call submit_result to finish.' }] });
      continue;
    }
    // Push the turn untouched: Gemini needs its thought signatures on the next call.
    contents.push(turn);

    const replies: Part[] = [];
    for (const call of calls) {
      const name = call.name ?? '';
      const response = await session.call(name, call.args);
      if (response) replies.push({ functionResponse: { id: call.id, name, response } });
    }
    if (!session.done) contents.push({ role: 'user', parts: replies });
  }
}
