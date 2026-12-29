import Groq from 'groq-sdk';
import { TOOL_DECLARATIONS, runTool } from '@/lib/agent/tools';
import {
  extractLeakedFunctionNames,
  stripLeakedFunctionSyntax,
  polishReplyTone,
  appendToolLinks,
} from '@/lib/agent/sanitizeReply';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';

// Production may still have old model names in env. Those IDs now 404.
const RETIRED_GEMINI_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-flash-001',
  'gemini-1.5-flash-002',
  'gemini-1.5-pro',
  'gemini-1.5-pro-001',
  'gemini-1.5-pro-002',
  'gemini-2.0-flash',
  'gemini-2.0-flash-001',
  'gemini-2.0-flash-lite',
  'gemini-2.0-flash-lite-001',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
]);

const RETIRED_GROQ_MODELS = new Set([
  'llama-3.1-8b-instant',
  'llama-3.3-70b-versatile',
  'llama3-8b-8192',
  'llama3-70b-8192',
  'gemma2-9b-it',
]);

function resolveGeminiModel() {
  const requested = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  return RETIRED_GEMINI_MODELS.has(requested)
    ? DEFAULT_GEMINI_MODEL
    : requested;
}

function resolveGroqModel() {
  const requested = (process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim();
  return RETIRED_GROQ_MODELS.has(requested) ? DEFAULT_GROQ_MODEL : requested;
}

function toGeminiTools() {
  return [
    {
      functionDeclarations: TOOL_DECLARATIONS.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      })),
    },
  ];
}

function toGroqTools() {
  return TOOL_DECLARATIONS.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));
}

function mapHistoryForGemini(history) {
  const mapped = (history || [])
    .filter((m) => m && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  // The website prepends a welcome assistant message. Gemini chat history
  // must start with a user turn.
  while (mapped.length && mapped[0].role !== 'user') {
    mapped.shift();
  }

  return mapped;
}

function getGeminiParts(data) {
  return data?.candidates?.[0]?.content?.parts || [];
}

function getGeminiTextFromParts(parts) {
  return parts
    .filter((p) => p.text)
    .map((p) => p.text)
    .join('')
    .trim();
}

function collectCallsFromParts(parts) {
  const structured = parts
    .filter((p) => p.functionCall)
    .map((p) => ({
      name: p.functionCall.name,
      args: p.functionCall.args || {},
    }));
  if (structured.length) return structured;

  const leaked = extractLeakedFunctionNames(getGeminiTextFromParts(parts));
  return leaked.map((name) => ({ name, args: {} }));
}

async function geminiGenerate({ apiKey, systemPrompt, contents }) {
  const model = resolveGeminiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      tools: toGeminiTools(),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      data?.error?.message || `Gemini request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data;
}

async function chatWithGemini({ systemPrompt, history, userMessage }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY not set');

  const contents = mapHistoryForGemini(history);
  contents.push({ role: 'user', parts: [{ text: userMessage }] });

  const toolResults = [];
  let parts = [];

  for (let rounds = 0; rounds < 6; rounds += 1) {
    const data = await geminiGenerate({ apiKey, systemPrompt, contents });
    parts = getGeminiParts(data);
    const calls = collectCallsFromParts(parts);
    if (!calls.length || rounds === 5) break;

    contents.push({ role: 'model', parts });
    contents.push({
      role: 'user',
      parts: calls.map((call) => {
        const result = runTool(call.name, call.args || {});
        toolResults.push(result);
        return {
          functionResponse: {
            name: call.name,
            response: result,
          },
        };
      }),
    });
  }

  let text = stripLeakedFunctionSyntax(getGeminiTextFromParts(parts) || '');

  if (!text && toolResults.length) {
    text = 'Here are the best ways to reach me directly.';
  }

  text = polishReplyTone(appendToolLinks(text, toolResults));

  if (text) return text;

  return 'I had trouble forming a reply. Please try rephrasing your question about my work or education.';
}

async function chatWithGroq({ systemPrompt, history, userMessage }) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY not set');

  const groq = new Groq({ apiKey });
  const messages = [
    { role: 'system', content: systemPrompt },
    ...(history || []).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: 'user', content: userMessage },
  ];

  const toolResults = [];
  let rounds = 0;

  while (rounds < 5) {
    const completion = await groq.chat.completions.create({
      model: resolveGroqModel(),
      messages,
      tools: toGroqTools(),
      tool_choice: 'auto',
    });

    const choice = completion.choices[0];
    const message = choice.message;

    if (choice.finish_reason !== 'tool_calls' || !message.tool_calls?.length) {
      let text = polishReplyTone(
        stripLeakedFunctionSyntax(message.content || '')
      );
      text = appendToolLinks(text, toolResults);
      return text;
    }

    messages.push(message);

    for (const toolCall of message.tool_calls) {
      const args = JSON.parse(toolCall.function.arguments || '{}');
      const result = runTool(toolCall.function.name, args);
      toolResults.push(result);
      messages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: JSON.stringify(result),
      });
    }

    rounds += 1;
  }

  return 'Sorry, I could not complete that request. Please try again.';
}

export async function generateChatReply({ systemPrompt, history, userMessage }) {
  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase();

  try {
    if (provider === 'groq') {
      return await chatWithGroq({ systemPrompt, history, userMessage });
    }
    return await chatWithGemini({ systemPrompt, history, userMessage });
  } catch (primaryError) {
    if (provider === 'gemini' && process.env.GROQ_API_KEY) {
      return chatWithGroq({ systemPrompt, history, userMessage });
    }
    if (provider === 'groq' && process.env.GEMINI_API_KEY) {
      return chatWithGemini({ systemPrompt, history, userMessage });
    }
    throw primaryError;
  }
}
