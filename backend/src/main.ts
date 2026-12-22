import { Logger } from '@nestjs/common';
import { aiConfigured, aiModel, config } from './config.js';
import { createApp } from './server.js';
import { resumeStuckMessages } from './inbox/processing.js';

const log = new Logger('Bootstrap');
const app = await createApp();
await app.listen(config.port, '0.0.0.0');

log.log(`API on http://localhost:${config.port} (${config.llmProvider} ${aiModel()}, today ${config.today})`);
if (!aiConfigured()) log.warn('No OPENAI_API_KEY or GEMINI_API_KEY set: messages will not be processed.');
await resumeStuckMessages();
