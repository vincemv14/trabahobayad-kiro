// =============================================================================
// TrabahoBayad Backend — Gig Matcher Service (Groq API — Free Tier)
// Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7
// =============================================================================

import { eq, and } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import type { GigMatch, GigMatchFactors } from '../types/index.js';
import {
  MAX_GIG_FEED_SIZE,
  NO_GIGS_THRESHOLD,
  GIG_SCORING_WEIGHTS,
  MAX_REASONING_LENGTH,
} from '../constants.js';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'llama-3.3-70b-versatile';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DebtorProfile {
  id: string;
  skills: string[];
  deviceType: string;
  province: string;
}

interface GigRecord {
  id: string;
  title: string;
  description: string;
  requiredSkills: string[];
  requiredDevice: string | null;
  province: string | null;
  payAmount: string;
}

interface GigScore {
  gigId: string;
  skillsMatch: number;
  deviceCompatibility: number;
  provinceProximity: number;
  tierLevel: number;
  reasoning: string;
}

// ─── Prompt ──────────────────────────────────────────────────────────────────

const GIG_SCORING_SYSTEM_PROMPT = `You are a gig matching AI for TrabahoBayad, a Philippine debt rehabilitation platform. Your job is to score how well each gig matches a debtor's profile.

## Scoring Factors (must be 0-100 each)

1. **skillsMatch** (weight: 40%) — How well the debtor's skills match the gig's required skills. 100 = perfect match, 0 = no overlap at all.
2. **deviceCompatibility** (weight: 25%) — Whether the debtor's device meets the gig's requirement. laptop > smartphone > basic_android (higher devices can do lower device gigs). 100 = meets or exceeds requirement, 50 = close but not ideal, 0 = incompatible.
3. **provinceProximity** (weight: 20%) — Whether debtor and gig are in the same province. 100 = same province, 70 = nearby/no province restriction on gig, 0 = far/incompatible.
4. **tierLevel** (weight: 15%) — Based on how many relevant skills the debtor has for this gig type. More relevant skills = higher tier. 100 = expert level, 50 = adequate, 0 = beginner.

## Instructions

For each gig, provide:
- Individual factor scores (0-100)
- A short reasoning in Filipino (max 150 characters) summarizing the top 2 factors that contributed to the match. Use encouraging, motivational Filipino language.

Respond with ONLY a valid JSON array (no markdown, no explanation):
[{"gigId": "...", "skillsMatch": number, "deviceCompatibility": number, "provinceProximity": number, "tierLevel": number, "reasoning": "..."}]

## Rules
- Each factor score must be 0-100
- Reasoning MUST be in Filipino (Tagalog), max 150 characters
- Reasoning should highlight the top 2 matching factors
- Be fair and consistent in scoring across all gigs
- If a gig has no province requirement, give provinceProximity at least 70
- If a gig has no device requirement, give deviceCompatibility 100
`;

// ─── Service ─────────────────────────────────────────────────────────────────

/**
 * Gig Matcher Service that uses Groq API (free tier) to score gigs against
 * debtor profiles. Uses Llama 3.3 70B via Groq's OpenAI-compatible endpoint.
 */
export class GigMatcherService {
  private apiKey: string;

  constructor() {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error(
        'GROQ_API_KEY environment variable is required for Gig Matcher'
      );
    }
    this.apiKey = apiKey;
  }

  /**
   * Scores all active gigs for a debtor and returns top matches.
   */
  async matchGigs(debtorId: string): Promise<GigMatch[]> {
    const debtor = await this.getDebtorProfile(debtorId);
    this.validateProfile(debtor);

    const gigs = await this.getActiveGigs();
    if (gigs.length === 0) return [];

    const scores = await this.scoreGigsWithGroq(debtor, gigs);
    const matches = this.calculateWeightedScores(scores);

    const validMatches = matches.filter((m) => m.score > 0);
    if (validMatches.every((m) => m.score < NO_GIGS_THRESHOLD)) return [];

    return validMatches
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_GIG_FEED_SIZE);
  }

  /**
   * Re-scores gigs for all active debtors (called when new gigs are added).
   */
  async rescoreAll(): Promise<void> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const activeDebtors = await db
      .select({
        id: schema.debtors.id,
        skills: schema.debtors.skills,
        deviceType: schema.debtors.deviceType,
        province: schema.debtors.province,
        lastLoginAt: schema.debtors.lastLoginAt,
      })
      .from(schema.debtors)
      .where(eq(schema.debtors.status, 'active'));

    const recentDebtors = activeDebtors.filter((d) => {
      if (!d.lastLoginAt) return false;
      return new Date(d.lastLoginAt) >= thirtyDaysAgo;
    });

    for (const debtor of recentDebtors) {
      try {
        if (debtor.skills.length === 0 || !debtor.deviceType || !debtor.province) continue;
        await this.matchGigs(debtor.id);
      } catch (error) {
        console.error(
          `[GigMatcher] Failed to rescore for debtor ${debtor.id}:`,
          error instanceof Error ? error.message : String(error)
        );
      }
    }
  }

  // ─── Private Methods ─────────────────────────────────────────────────────

  private async getDebtorProfile(debtorId: string): Promise<DebtorProfile> {
    const results = await db
      .select({
        id: schema.debtors.id,
        skills: schema.debtors.skills,
        deviceType: schema.debtors.deviceType,
        province: schema.debtors.province,
      })
      .from(schema.debtors)
      .where(eq(schema.debtors.id, debtorId));

    if (results.length === 0) throw new Error(`Debtor not found: ${debtorId}`);
    return results[0];
  }

  private validateProfile(debtor: DebtorProfile): void {
    const missingFields: string[] = [];
    if (!debtor.skills || debtor.skills.length === 0) missingFields.push('skills');
    if (!debtor.deviceType) missingFields.push('device_type');
    if (!debtor.province) missingFields.push('province');
    if (missingFields.length > 0) throw new ProfileIncompleteError(missingFields);
  }

  private async getActiveGigs(): Promise<GigRecord[]> {
    return db
      .select({
        id: schema.gigs.id,
        title: schema.gigs.title,
        description: schema.gigs.description,
        requiredSkills: schema.gigs.requiredSkills,
        requiredDevice: schema.gigs.requiredDevice,
        province: schema.gigs.province,
        payAmount: schema.gigs.payAmount,
      })
      .from(schema.gigs)
      .where(eq(schema.gigs.status, 'active'));
  }

  /**
   * Calls Groq API to score gigs against the debtor profile.
   */
  private async scoreGigsWithGroq(
    debtor: DebtorProfile,
    gigs: GigRecord[]
  ): Promise<GigScore[]> {
    const userMessage = `## Debtor Profile
- Skills: ${debtor.skills.join(', ')}
- Device: ${debtor.deviceType}
- Province: ${debtor.province}

## Available Gigs
${gigs
  .map(
    (g) =>
      `- ID: ${g.id} | Title: ${g.title} | Skills: ${g.requiredSkills.join(', ')} | Device: ${g.requiredDevice || 'any'} | Province: ${g.province || 'any'} | Pay: ₱${g.payAmount}`
  )
  .join('\n')}

Score each gig for this debtor profile.`;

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
            { role: 'system', content: GIG_SCORING_SYSTEM_PROMPT },
            { role: 'user', content: userMessage },
          ],
          max_tokens: 2048,
          temperature: 0.1,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`Groq API error (${response.status}): ${errorBody}`);
      }

      const data = await response.json();
      rawResponse = data.choices?.[0]?.message?.content || '';
    } catch (error) {
      throw new Error(
        `Gig scoring failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    // Parse response — strip markdown fences if present
    let cleanJson = rawResponse.trim();
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    }

    let parsed: GigScore[];
    try {
      parsed = JSON.parse(cleanJson);
    } catch {
      throw new Error(`Failed to parse Groq gig scoring response as JSON: ${rawResponse}`);
    }

    if (!Array.isArray(parsed)) {
      throw new Error(`Invalid Groq response: expected array, got ${typeof parsed}`);
    }

    return parsed;
  }

  private calculateWeightedScores(scores: GigScore[]): GigMatch[] {
    return scores.map((score) => {
      const factors: GigMatchFactors = {
        skillsMatch: clamp(score.skillsMatch, 0, 100),
        deviceCompatibility: clamp(score.deviceCompatibility, 0, 100),
        provinceProximity: clamp(score.provinceProximity, 0, 100),
        tierLevel: clamp(score.tierLevel, 0, 100),
      };

      const totalScore = Math.round(
        factors.skillsMatch * GIG_SCORING_WEIGHTS.skillsMatch +
          factors.deviceCompatibility * GIG_SCORING_WEIGHTS.deviceCompatibility +
          factors.provinceProximity * GIG_SCORING_WEIGHTS.provinceProximity +
          factors.tierLevel * GIG_SCORING_WEIGHTS.tierLevel
      );

      const reasoning = score.reasoning
        ? score.reasoning.slice(0, MAX_REASONING_LENGTH)
        : '';

      return {
        gigId: score.gigId,
        score: clamp(totalScore, 0, 100),
        reasoning,
        factors,
      };
    });
  }
}

// ─── Custom Error ────────────────────────────────────────────────────────────

/**
 * Error thrown when a debtor's profile is missing required fields for gig matching.
 * The frontend should display a Filipino prompt directing the debtor to complete their profile.
 */
export class ProfileIncompleteError extends Error {
  public readonly missingFields: string[];

  constructor(missingFields: string[]) {
    super(
      `Profile incomplete: missing ${missingFields.join(', ')}. Kumpletuhin muna ang iyong profile bago makita ang mga gig.`
    );
    this.name = 'ProfileIncompleteError';
    this.missingFields = missingFields;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ─── Singleton Export ────────────────────────────────────────────────────────

let gigMatcherInstance: GigMatcherService | null = null;

export function getGigMatcherService(): GigMatcherService {
  if (!gigMatcherInstance) {
    gigMatcherInstance = new GigMatcherService();
  }
  return gigMatcherInstance;
}
