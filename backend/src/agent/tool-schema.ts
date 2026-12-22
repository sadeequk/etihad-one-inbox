import { z } from 'zod';
import type { FunctionDeclaration } from '@google/genai';
import type { ChatCompletionFunctionTool } from 'openai/resources/chat/completions';
import { lookupTools } from '../tools/lookup-tools.js';
import { DEPARTMENTS, RECORD_TYPE_KEYS, allFieldKeys } from '../domain/records.js';

export const SUBMIT = 'submit_result';

function toJsonSchema(shape: z.ZodRawShape) {
  const { $schema: _drop, ...schema } = z.toJSONSchema(z.object(shape)) as Record<string, unknown>;
  return schema;
}

function recordFields() {
  const properties: Record<string, unknown> = {};
  for (const { key, type } of allFieldKeys()) {
    properties[key] = { type: type === 'number' ? 'number' : 'string' };
  }
  return { type: 'object', properties, description: 'Field values for this record type. Leave out anything not known.' };
}

const submitTool: FunctionDeclaration = {
  name: SUBMIT,
  description:
    'Finish: submit the draft records for this message (they go to staff for review, nothing is saved yet) and, if needed, a follow-up question for the sender.',
  parametersJsonSchema: {
    type: 'object',
    properties: {
      summary: { type: 'string', description: 'One English line describing the whole message.' },
      language: { type: 'string', enum: ['english', 'roman_urdu', 'urdu', 'mixed'] },
      records: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            record_type: { type: 'string', enum: RECORD_TYPE_KEYS },
            department: { type: 'string', enum: [...DEPARTMENTS] },
            summary: { type: 'string' },
            confidence: { type: 'number', minimum: 0, maximum: 1 },
            fields: recordFields(),
            evidence: { type: 'array', items: { type: 'string' } },
          },
          required: ['record_type', 'department', 'summary', 'confidence', 'fields', 'evidence'],
        },
      },
      follow_up_question: {
        type: 'string',
        description: 'Question to send back to the sender, in their language. Empty string if nothing is missing.',
      },
      missing_info: { type: 'array', items: { type: 'string' } },
      injection_detected: { type: 'boolean' },
      injection_note: { type: 'string' },
    },
    required: ['summary', 'language', 'records', 'follow_up_question', 'missing_info', 'injection_detected', 'injection_note'],
  },
};

export const geminiTools: FunctionDeclaration[] = [
  ...lookupTools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: toJsonSchema(t.input) })),
  submitTool,
];

export const openaiTools: ChatCompletionFunctionTool[] = geminiTools.map((d) => ({
  type: 'function',
  function: { name: d.name ?? '', description: d.description, parameters: d.parametersJsonSchema as Record<string, unknown> },
}));
