import { config } from '../config.js';
import * as gemini from './gemini.js';
import * as openai from './openai.js';
import type { ImageExtraction, VoiceExtraction } from './types.js';

export type { ImageExtraction, VoiceExtraction } from './types.js';

const provider = () => (config.llmProvider === 'openai' ? openai : gemini);

export const transcribeVoice = (audio: Buffer, mime: string): Promise<VoiceExtraction> => provider().transcribeVoice(audio, mime);
export const readImage = (image: Buffer, mime: string): Promise<ImageExtraction> => provider().readImage(image, mime);
