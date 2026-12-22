import 'dotenv/config';

const openaiApiKey = process.env.OPENAI_API_KEY ?? '';
// OpenAI is used when its key is set, Gemini otherwise. LLM_PROVIDER=gemini|openai forces one.
const llmProvider: 'openai' | 'gemini' =
  process.env.LLM_PROVIDER === 'gemini' || process.env.LLM_PROVIDER === 'openai'
    ? process.env.LLM_PROVIDER
    : openaiApiKey
      ? 'openai'
      : 'gemini';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgres://localhost:5432/one_inbox',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  llmProvider,
  openaiApiKey,
  openaiOrganization: process.env.OPENAI_ORGANIZATION ?? '',
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4.1',
  // Speech-to-text model that handles Urdu.
  openaiTranscribeModel: process.env.OPENAI_TRANSCRIBE_MODEL ?? 'gpt-4o-transcribe',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  // An alias that follows Google's current Flash model. Override with a pinned id if needed.
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
  // Free-tier Gemini keys have low per-minute limits; the eval runner waits this long between cases.
  evalDelayMs: Number(process.env.EVAL_DELAY_MS ?? (llmProvider === 'gemini' ? 4000 : 0)),
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  // "Today" for the agent. Fixed dates make the eval reproducible; unset means the real date.
  today: process.env.AGENT_TODAY ?? new Date().toISOString().slice(0, 10),
};

/** The model the agent runs on, for logs, the UI and eval reports. */
export const aiModel = () => (config.llmProvider === 'openai' ? config.openaiModel : config.geminiModel);
export const aiConfigured = () => Boolean(config.llmProvider === 'openai' ? config.openaiApiKey : config.geminiApiKey);
