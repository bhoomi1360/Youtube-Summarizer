import OpenAI from 'openai';

function getClient() {
  const apiKey = process.env.OPENROUTER_API_KEY || '';
  return new OpenAI({
    baseURL: 'https://openrouter.ai/api/v1',
    apiKey: apiKey || 'dummy_key',
    defaultHeaders: {
      'HTTP-Referer': 'https://youtube-summarizer.app',
      'X-Title': 'YouTube Summarizer',
    },
  });
}

export interface SummarySection {
  heading: string;
  content: string;
}

export interface VideoSummary {
  title: string;
  overview: string;
  keyPoints: string[];
  detailedNotes: SummarySection[];
  takeaways: string[];
  topics: string[];
}

// Model chain — primary first, every fallback tried if previous fails.
// On 429 (rate limit), we move immediately to the NEXT model — no wasted wait time.
const MODELS = [
  { id: 'meta-llama/llama-3.3-70b-instruct:free',            maxTokens: 4096 }, // Llama 3.3 70B
  { id: 'google/gemma-4-31b-it:free',                        maxTokens: 4096 }, // Gemma 4 31B
  { id: 'nvidia/nemotron-3-super-120b-a12b:free',            maxTokens: 4096 }, // Nemotron Super
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free',            maxTokens: 4096 }, // Nemotron Ultra
  { id: 'qwen/qwen3-next-80b-a3b-instruct:free',             maxTokens: 4096 }, // Qwen3 Next 80B
  { id: 'google/gemma-4-26b-a4b-it:free',                   maxTokens: 4096 }, // Gemma 4 26B
  { id: 'poolside/laguna-m.1:free',                          maxTokens: 4096 }, // Poolside Laguna M.1
  { id: 'openrouter/free',                                   maxTokens: 4096 }, // Smart free router
  { id: 'nousresearch/hermes-3-llama-3.1-405b:free',         maxTokens: 4096 }, // Hermes 3 405B
  { id: 'nvidia/nemotron-3-nano-30b-a3b:free',               maxTokens: 4096 }, // Nemotron Nano 30B
  { id: 'openai/gpt-oss-20b:free',                           maxTokens: 4096 }, // GPT-OSS 20B
];

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Calls a single model ONCE. On 429 rate-limit, throws immediately so
 * runWithFallback can skip to the next model without wasting time.
 */
async function callModel(
  modelId: string,
  maxTokens: number,
  prompt: string
): Promise<string | null> {
  const client = getClient();
  const response = await client.chat.completions.create({
    model: modelId,
    messages: [{ role: 'user', content: prompt }],
    max_tokens: maxTokens,
    temperature: 0.2,
  });
  return response.choices[0]?.message?.content ?? null;
}

/**
 * Tries every model in the chain in order.
 * On 429 or any error, immediately skips to the next model.
 * Returns parsed VideoSummary from the first successful model.
 */
async function runWithFallback(prompt: string): Promise<VideoSummary> {
  let lastError = 'All models exhausted';

  for (const { id, maxTokens } of MODELS) {
    try {
      console.log(`[OpenRouter] Trying model: ${id}`);
      const raw = await callModel(id, maxTokens, prompt);

      if (!raw) {
        lastError = `${id} returned empty content`;
        console.warn(`[OpenRouter] Empty content from ${id}, moving on...`);
        continue;
      }

      const parsed = parseJsonResponse(raw);
      console.log(`[OpenRouter] ✓ Success: ${id}`);
      return parsed;

    } catch (err: any) {
      const status = err?.status ?? err?.code;
      const msg = (err?.message ?? String(err)).substring(0, 120);
      console.warn(`[OpenRouter] ✗ ${id} failed (${status}): ${msg}`);
      lastError = `${id}: ${msg}`;
      // No sleep — immediately try the next model
    }
  }

  throw new Error(`AI generation failed. All free models are currently busy or rate-limited. Please try again in a moment.`);
}

// Chunk transcript into ~3500-word segments
function chunkTranscript(text: string, wordsPerChunk = 3500): string[] {
  const words = text.split(/\s+/);
  if (words.length <= wordsPerChunk) return [text];

  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    chunks.push(words.slice(i, i + wordsPerChunk).join(' '));
  }
  return chunks;
}

function buildChunkPrompt(chunk: string, partNum: number, totalParts: number, videoTitle?: string): string {
  return `You are an Expert Professor, Senior Technical Author, and Educational Content Creator.

TASK: Convert this transcript segment (Part ${partNum} of ${totalParts}) into COMPLETE, TEXTBOOK-QUALITY STUDY NOTES. Write as if authoring a university-level textbook chapter. The reader has ZERO prior knowledge.

${videoTitle ? `Video Title: ${videoTitle}\n` : ''}
=== TRANSCRIPT SEGMENT (PART ${partNum}/${totalParts}) ===
${chunk}
=== END SEGMENT ===

STRICT RULES:
1. NEVER write: "The instructor explains...", "The speaker says...", "In this video...". Teach directly.
2. NEVER summarize. Expand every concept: Definition → Purpose → How it works → Analogy → Examples → Pros/Cons → Best Practices → Common Mistakes.
3. Use Markdown: ## headings, **bold**, bullet lists, \`\`\`code blocks\`\`\`, tables, > blockquotes.
4. If code appears: rewrite cleanly, explain every line and keyword, show expected output.
5. Introduce every technical term from scratch — assume zero prior knowledge.

Output ONLY a raw JSON object (no markdown fences, no extra text):
{
  "title": "Textbook-quality descriptive chapter title",
  "overview": "Rigorous academic introduction: define the topic, its importance, prerequisites, and what the reader will learn. 5-6 detailed sentences.",
  "keyPoints": [
    "CONCEPT NAME: Complete definition with precision. Include what it is, why it exists, when it is used, and a real-world analogy. Write as a full educational paragraph."
  ],
  "detailedNotes": [
    {
      "heading": "Section/Topic Heading",
      "content": "Write a full textbook subsection. Cover: Definition, Purpose, Internal mechanism, Step-by-step working, Analogy, Syntax (if applicable), Code example with line-by-line explanation (if applicable), Advantages, Disadvantages, Best Practices, Common Mistakes. Use Markdown formatting inside this string. Minimum 5-8 sentences."
    }
  ],
  "takeaways": [
    "Specific, actionable insight a student should remember and apply."
  ],
  "topics": [
    "Subject tag"
  ]
}`;
}

function parseJsonResponse(raw: string): VideoSummary {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as VideoSummary;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as VideoSummary;
      } catch {
        // fall through
      }
    }
    throw new Error('Could not parse AI response as JSON: ' + cleaned.substring(0, 200));
  }
}

export async function summarizeTranscript(
  transcript: string,
  videoTitle?: string
): Promise<VideoSummary> {
  const chunks = chunkTranscript(transcript, 3500);
  console.log(`[Summarizer] Processing ${chunks.length} chunk(s) in parallel...`);

  // Run all chunks concurrently to drastically reduce waiting time
  const summaries = await Promise.all(
    chunks.map(async (chunk, idx) => {
      console.log(`[Summarizer] Starting Chunk ${idx + 1}/${chunks.length}`);
      const prompt = buildChunkPrompt(chunk, idx + 1, chunks.length, videoTitle);
      const summary = await runWithFallback(prompt);
      console.log(`[Summarizer] Completed Chunk ${idx + 1}/${chunks.length}`);
      return summary;
    })
  );

  // Merge all chunks into one final VideoSummary
  const finalTitle = summaries[0]?.title || videoTitle || 'Comprehensive Study Guide';

  const combinedOverview = summaries.length === 1
    ? summaries[0].overview
    : summaries
        .map((s, idx) => `### Chapter ${idx + 1}\n${s.overview}`)
        .join('\n\n');

  const dedupeStrings = (arrays: string[][]): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const arr of arrays) {
      if (!arr) continue;
      for (const item of arr) {
        const key = item.trim().toLowerCase();
        if (!seen.has(key)) { seen.add(key); result.push(item); }
      }
    }
    return result;
  };

  const dedupeNotes = (arrays: SummarySection[][]): SummarySection[] => {
    const seen = new Map<string, SummarySection>();
    for (const arr of arrays) {
      if (!arr) continue;
      for (const note of arr) {
        const key = note.heading.toLowerCase().trim();
        if (!seen.has(key)) {
          seen.set(key, { ...note });
        } else {
          // Merge content from duplicate headings — never drop detail
          seen.get(key)!.content += '\n\n' + note.content;
        }
      }
    }
    return Array.from(seen.values());
  };

  return {
    title: finalTitle,
    overview: combinedOverview,
    keyPoints: dedupeStrings(summaries.map(s => s.keyPoints || [])),
    detailedNotes: dedupeNotes(summaries.map(s => s.detailedNotes || [])),
    takeaways: dedupeStrings(summaries.map(s => s.takeaways || [])),
    topics: dedupeStrings(summaries.map(s => s.topics || [])),
  };
}
