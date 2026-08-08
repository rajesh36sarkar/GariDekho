import OpenAI from 'openai';

// OpenAI model, running on trial credit. gpt-4o-mini is the cheap/fast
// option and is what new accounts' free trial credit is meant to cover —
// swap the model string here if you outgrow it or move to a paid budget,
// this file is the only place that needs to change.
//
// IMPORTANT — OpenAI's API has NO permanent free tier. New accounts get a
// small amount of trial credit that EXPIRES (typically a few months after
// signup, sooner if unused) — once it's gone, requests fail with a billing
// error unless you add a payment method. If that happens and you want
// zero-cost chat again, the previous integration was Gemini's free tier
// (see git history for src/lib/ai.js, or swap this file's internals back
// to the @google/genai SDK) — chat.js and every other caller are unaware
// of which provider is behind chatWithTools, so switching back doesn't
// touch anything outside this file.
const MODEL = 'gpt-4o-mini';
const MAX_TOOL_ITERATIONS = 4;

/**
 * @param {Object} params
 * @param {string} params.system - system prompt
 * @param {Array<{role: 'user'|'assistant', content: string}>} params.messages
 *   - plain chat history, one string per turn (this is what AIChatWidget
 *     actually sends — see src/components/ai/AIChatWidget.jsx)
 * @param {Array} params.tools - Anthropic-style tool definitions
 *   ({ name, description, input_schema })
 * @param {(name: string, input: object) => Promise<object>} params.executeTool
 *   - called with a tool name + its input, must return a JSON-serializable result
 * @returns {Promise<{ text: string, toolCalls: Array<{name: string, input: object, result: object}> }>}
 */
export async function chatWithTools({ system, messages, tools, executeTool }) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not set — get a key (and check your trial credit balance) at https://platform.openai.com/api-keys and add it to your environment.');
  }

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  // OpenAI expects { role: 'system'|'user'|'assistant'|'tool', content }.
  // Our caller always sends plain-string content (see chat.js and
  // AIChatWidget.jsx), so this mapping only needs to handle that shape —
  // no Anthropic-style content-block arrays ever actually arrive here.
  const conversation = [
    { role: 'system', content: system },
    ...messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
    })),
  ];

  const toolCalls = [];

  // OpenAI's tools array wraps each function definition under a "function"
  // key with a "parameters" field. Our tool definitions already use
  // Anthropic's input_schema field, which is plain JSON Schema
  // (type/properties/enum) — the same shape OpenAI's "parameters" field
  // expects, so this is a straight rename, not a format conversion.
  const openaiTools = tools?.length
    ? tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.input_schema,
        },
      }))
    : undefined;

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    let response;
    try {
      response = await client.chat.completions.create({
        model: MODEL,
        messages: conversation,
        tools: openaiTools,
      });
    } catch (err) {
      // Surface a clear, actionable error instead of letting the loop
      // silently fall through to the "having trouble" fallback text —
      // the API route's catch block logs this and reports a 502, but
      // only if the real reason makes it into the log. A billing/quota
      // error (trial credit exhausted) will surface here as err.message.
      throw new Error(`OpenAI API request failed: ${err.message || err}`);
    }

    const choice = response.choices?.[0];
    const responseMessage = choice?.message;
    const functionCalls = responseMessage?.tool_calls || [];

    if (functionCalls.length === 0) {
      return { text: responseMessage?.content || '', toolCalls };
    }

    // Push the model's turn (including its tool_calls) back into history
    // before executing the tools, so the next request has the full
    // back-and-forth — OpenAI requires the assistant message with
    // tool_calls to precede the corresponding tool result messages.
    conversation.push(responseMessage);

    for (const call of functionCalls) {
      let args = {};
      try {
        args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
      } catch {
        args = {};
      }

      let result;
      try {
        result = await executeTool(call.function.name, args);
      } catch (err) {
        result = { error: err.message };
      }

      toolCalls.push({ name: call.function.name, input: args, result });

      // Each tool result goes back as its own 'tool' role message,
      // matched to the call via tool_call_id — OpenAI has no batched
      // "functionResponse" turn the way Gemini does.
      conversation.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  // Hit the iteration cap without a final text answer — fail soft.
  return {
    text: "Sorry, I'm having trouble processing that right now — try rephrasing or use the regular search filters.",
    toolCalls,
  };
}
