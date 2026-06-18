// =============================================================================
// TrabahoBayad Backend — NLP Classifier Service Tests
// =============================================================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { HardshipClassification } from '../types/index.js';

// Mock the Anthropic SDK
vi.mock('@anthropic-ai/sdk', () => {
  const mockCreate = vi.fn();
  return {
    default: class MockAnthropic {
      messages = { create: mockCreate };
      static APIError = class APIError extends Error {
        status: number;
        constructor(status: number, message: string) {
          super(message);
          this.status = status;
          this.name = 'APIError';
        }
      };
    },
  };
});

describe('NlpService', () => {
  let NlpService: typeof import('./nlp.service.js').NlpService;
  let mockCreate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.resetModules();
    process.env.ANTHROPIC_API_KEY = 'test-key-123';

    // Re-import to get fresh module with mocks
    const sdk = await import('@anthropic-ai/sdk');
    const module = await import('./nlp.service.js');
    NlpService = module.NlpService;

    // Get reference to the mock create function
    const instance = new NlpService();
    mockCreate = (instance as any).client.messages.create;
  });

  afterEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
    vi.restoreAllMocks();
  });

  describe('constructor', () => {
    it('should throw if ANTHROPIC_API_KEY is not set', async () => {
      delete process.env.ANTHROPIC_API_KEY;
      vi.resetModules();
      const module = await import('./nlp.service.js');
      expect(() => new module.NlpService()).toThrow(
        'ANTHROPIC_API_KEY environment variable is required'
      );
    });

    it('should create instance when ANTHROPIC_API_KEY is set', () => {
      expect(() => new NlpService()).not.toThrow();
    });
  });

  describe('classifyHardship', () => {
    it('should classify a Filipino hardship message correctly', async () => {
      const service = new NlpService();
      mockCreate.mockResolvedValueOnce({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              isHardship: true,
              confidence: 92,
              detectedPhrases: ['walang trabaho', 'di ko kaya magbayad'],
            }),
          },
        ],
      });

      const result = await service.classifyHardship(
        'Wala akong trabaho, di ko kaya magbayad ng utang ko'
      );

      expect(result.isHardship).toBe(true);
      expect(result.confidence).toBe(92);
      expect(result.detectedPhrases).toContain('walang trabaho');
      expect(result.detectedPhrases).toContain('di ko kaya magbayad');
      expect(result.rawResponse).toBeDefined();
    });

    it('should classify a non-hardship message correctly', async () => {
      const service = new NlpService();
      mockCreate.mockResolvedValueOnce({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              isHardship: false,
              confidence: 10,
              detectedPhrases: [],
            }),
          },
        ],
      });

      const result = await service.classifyHardship('Kumusta ka? Busy lang ako today.');

      expect(result.isHardship).toBe(false);
      expect(result.confidence).toBe(10);
      expect(result.detectedPhrases).toHaveLength(0);
    });

    it('should clamp confidence above 100 to 100', async () => {
      const service = new NlpService();
      mockCreate.mockResolvedValueOnce({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              isHardship: true,
              confidence: 150,
              detectedPhrases: ['walang pera'],
            }),
          },
        ],
      });

      const result = await service.classifyHardship('Walang pera');

      expect(result.confidence).toBe(100);
    });

    it('should clamp confidence below 0 to 0', async () => {
      const service = new NlpService();
      mockCreate.mockResolvedValueOnce({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              isHardship: false,
              confidence: -5,
              detectedPhrases: [],
            }),
          },
        ],
      });

      const result = await service.classifyHardship('Random message');

      expect(result.confidence).toBe(0);
    });

    it('should include rawResponse from Claude in the result', async () => {
      const service = new NlpService();
      const mockResponse = JSON.stringify({
        isHardship: true,
        confidence: 85,
        detectedPhrases: ['unemployed'],
      });

      mockCreate.mockResolvedValueOnce({
        content: [{ type: 'text', text: mockResponse }],
      });

      const result = await service.classifyHardship('I am unemployed');

      expect(result.rawResponse).toBe(mockResponse);
    });

    it('should throw meaningful error when Claude API fails', async () => {
      const service = new NlpService();
      mockCreate.mockRejectedValueOnce(new Error('Network timeout'));

      await expect(
        service.classifyHardship('Test message')
      ).rejects.toThrow('NLP classification failed: Network timeout');
    });

    it('should throw error when Claude returns non-text content', async () => {
      const service = new NlpService();
      mockCreate.mockResolvedValueOnce({
        content: [{ type: 'image', source: {} }],
      });

      await expect(
        service.classifyHardship('Test message')
      ).rejects.toThrow('Unexpected Claude response format');
    });

    it('should throw error when Claude returns invalid JSON', async () => {
      const service = new NlpService();
      mockCreate.mockResolvedValueOnce({
        content: [{ type: 'text', text: 'This is not JSON' }],
      });

      await expect(
        service.classifyHardship('Test message')
      ).rejects.toThrow('Failed to parse Claude response as JSON');
    });

    it('should throw error when Claude returns JSON with wrong structure', async () => {
      const service = new NlpService();
      mockCreate.mockResolvedValueOnce({
        content: [
          {
            type: 'text',
            text: JSON.stringify({ wrong: 'structure' }),
          },
        ],
      });

      await expect(
        service.classifyHardship('Test message')
      ).rejects.toThrow('Invalid Claude response structure');
    });

    it('should pass the message in the prompt to Claude', async () => {
      const service = new NlpService();
      const testMessage = 'Walang trabaho, hirap magbayad';

      mockCreate.mockResolvedValueOnce({
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              isHardship: true,
              confidence: 88,
              detectedPhrases: ['walang trabaho', 'hirap magbayad'],
            }),
          },
        ],
      });

      await service.classifyHardship(testMessage);

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'claude-sonnet-4-6',
          max_tokens: 256,
          messages: [
            expect.objectContaining({
              role: 'user',
              content: expect.stringContaining(testMessage),
            }),
          ],
        })
      );
    });
  });
});
