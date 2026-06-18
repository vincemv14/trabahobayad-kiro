// =============================================================================
// TrabahoBayad Backend — NLP Classifier Service (Groq API — Free Tier)
// =============================================================================

import type { HardshipClassification } from '../types/index.js';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'llama-3.3-70b-versatile';

/**
 * System prompt for hardship classification.
 */
const SYSTEM_PROMPT = `You are a hardship detection classifier for a Philippine debt rehabilitation platform. Your job is to analyze SMS messages and determine if the sender is expressing financial hardship or difficulty paying debt.

## Hardship Phrase Examples (Filipino/English)

Common hardship indicators:
- "walang trabaho" (no job)
- "wala akong trabaho" (I don't have a job)
- "unemployed"
- "walang pera" (no money)
- "di ko kaya magbayad" (I can't afford to pay)
- "hirap magbayad" (hard to pay)
- "wala akong pambayad" (I have nothing to pay with)
- "nawalan ng trabaho" (lost my job)
- "nabaon sa utang" (buried in debt)
- "hindi ko na kaya" (I can't take it anymore)
- "wala akong income" (I have no income)
- "struggling financially"
- "can't pay my debt"
- "no source of income"
- "nahihirapan" (struggling/having difficulty)
- "gipit" (tight on money)
- "baon sa utang" (deep in debt)
- "walang makain" (nothing to eat)
- "need help paying"

## Rules
- Confidence should be 0-100 where 100 means absolutely certain hardship
- Include detected phrases that indicate hardship (exact or paraphrased from the message)
- If no hardship signals are found, return empty detectedPhrases array and low confidence
- Consider context: casual mentions of being "busy" are not hardship
- Mixed Filipino/English (Taglish) is common — analyze both languages

Respond with ONLY a valid JSON object in this exact format (no markdown, no explanation):
{"isHardship": boolean, "confidence": number, "detectedPhrases": ["phrase1", "phrase2"]}`;

/**
 * NLP Classifier Service that uses Groq API (free tier) to detect hardship
 * signals in SMS messages from Philippine debtors.
 * Uses Llama 3.3 70B via Groq's OpenAI-compatible endpoint.
 */
export class NlpService {
  private apiKey: string;

  constructor() {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error(
        'GROQ_API_KEY environment variable is required for NLP classification'
      );
    }
    this.apiKey = apiKey;
  }

  /**
   * Classifies an SMS message for hardship signals using Groq API.
   *
   * @param message - The raw SMS text to classify
   * @returns HardshipClassification with confidence score (0-100), detected phrases, and raw response
   * @throws Error if Groq API call fails or response cannot be parsed
   */
  async classifyHardship(message: string): Promise<HardshipClassification> {
    let rawResponse: string;

    try {
      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: `Analyze this SMS message for hardship signals:\n\n${message}` },
          ],
          max_tokens: 256,
          temperature: 0.1,
          response_format: { type: 'json_object' },
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(
          `Groq API error (${response.status}): ${errorBody}`
        );
      }

      const data = await response.json();
      rawResponse = data.choices?.[0]?.message?.content || '';
    } catch (error) {
      throw new Error(
        `NLP classification failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    // Parse Groq's JSON response
    let parsed: { isHardship: boolean; confidence: number; detectedPhrases: string[] };

    try {
      parsed = JSON.parse(rawResponse);
    } catch {
      throw new Error(
        `Failed to parse Groq response as JSON: ${rawResponse}`
      );
    }

    // Validate response structure
    if (
      typeof parsed.isHardship !== 'boolean' ||
      typeof parsed.confidence !== 'number' ||
      !Array.isArray(parsed.detectedPhrases)
    ) {
      throw new Error(
        `Invalid Groq response structure: ${rawResponse}`
      );
    }

    // Clamp confidence to 0-100 range (safety check)
    const confidence = Math.max(0, Math.min(100, parsed.confidence));

    return {
      isHardship: parsed.isHardship,
      confidence,
      detectedPhrases: parsed.detectedPhrases,
      rawResponse,
    };
  }
}

// Export singleton instance (lazy initialization)
let nlpServiceInstance: NlpService | null = null;

export function getNlpService(): NlpService {
  if (!nlpServiceInstance) {
    nlpServiceInstance = new NlpService();
  }
  return nlpServiceInstance;
}
