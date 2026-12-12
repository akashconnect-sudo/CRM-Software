/**
 * LLM provider abstraction for Pex AI.
 * Phase 1: stub + selection only. Phase 2+ wires Anthropic / self-hosted inference.
 */
import { env } from '../config/env.js';
import { AI_DEFAULT_MODELS } from '../constants/ai.js';
import { isAiInferenceReady } from './inferenceClient.js';

export function getAiProviderName() {
  const forced = String(env.aiProvider || '').toLowerCase();
  if (forced === 'anthropic' || forced === 'self_hosted' || forced === 'none') return forced;
  if (env.anthropicApiKey) return 'anthropic';
  if (isAiInferenceReady()) return 'self_hosted';
  return 'none';
}

export function isAiProviderReady() {
  const name = getAiProviderName();
  if (name === 'anthropic') return Boolean(env.anthropicApiKey);
  if (name === 'self_hosted') return isAiInferenceReady();
  return false;
}

export function resolveAiModel(preferred = 'haiku') {
  if (preferred === 'sonnet') return env.aiAnthropicModelSonnet || AI_DEFAULT_MODELS.sonnet;
  return env.aiAnthropicModelHaiku || AI_DEFAULT_MODELS.haiku;
}

/**
 * Chat entry point — not wired to Anthropic in Phase 1 (no live calls).
 * Callers should fall back to existing inferenceClient / job pipeline.
 */
export async function providerChat(_messages, _opts = {}) {
  const provider = getAiProviderName();
  if (provider === 'none') {
    throw Object.assign(new Error('No AI provider configured'), {
      statusCode: 503,
      code: 'AI_PROVIDER_UNAVAILABLE',
    });
  }
  throw Object.assign(
    new Error(`Provider "${provider}" chat is not enabled in Phase 1`),
    { statusCode: 501, code: 'AI_PROVIDER_NOT_IMPLEMENTED' }
  );
}
