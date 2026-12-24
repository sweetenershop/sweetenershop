import type { ModerationCheckResult, ModerationReason } from '../types';

export type ModerationContext = 'post' | 'reply' | 'direct_message';

const CLIENT_URL_PATTERNS: RegExp[] = [
  /https?:\/\/\S+/i,
  /\bwww\.\S+/i,
  /\b(?:bit\.ly|tinyurl\.com|t\.me|discord\.gg|linktr\.ee|beacons\.ai|stan\.store)\/\S*/i,
  /\b[a-z0-9-]{2,}\.(?:com|net|org|xyz|shop|store|link|info)(?:\/\S*|\b)/i,
  /\b[a-z0-9-]{2,}\.(?:io|co|me|gg|ly)\/\S+/i,
];

const CLIENT_HARM_PATTERNS: RegExp[] = [
  /\b(?:kys|kill\s+yourself|go\s+die|neck\s+yourself|end\s+your\s+life|cut\s+yourself)\b/i,
  /\b(?:n+i+g+g+(?:e+r+|a+)|f+a+g+g*(?:o+t+)?|r+e+t+a+r+d+(?:e+d+)?|tr+a+n+n+y+)\b/i,
];

const CLIENT_EXPLICIT_PATTERNS: RegExp[] = [
  /\b(?:onlyfans|send\s+nudes|porn(?:ography)?|sext(?:ing)?|blowjob|handjob)\b/i,
];

const CLIENT_MEDICAL_PATTERNS: RegExp[] = [
  /\b(?:stop\s+taking\s+(?:your\s+)?(?:meds|medication|insulin|prescription|chemo)|cure[sd]?\s+(?:cancer|diabetes|epilepsy|schizophrenia))\b/i,
];

function runLocalFallbackCheck(text: string): ModerationCheckResult {
  const clean = text.trim();
  if (!clean) return { allowed: true };

  for (const p of CLIENT_URL_PATTERNS) {
    if (p.test(clean)) {
      return {
        allowed: false,
        reason: 'links_or_spam',
        message: 'external links, outside handles, and promotional spam are not allowed.',
      };
    }
  }
  for (const p of CLIENT_HARM_PATTERNS) {
    if (p.test(clean)) {
      return {
        allowed: false,
        reason: 'harassment_or_harm',
        message: 'harassment, hate speech, or harmful messages are not allowed.',
      };
    }
  }
  for (const p of CLIENT_EXPLICIT_PATTERNS) {
    if (p.test(clean)) {
      return {
        allowed: false,
        reason: 'explicit_content',
        message: 'explicit or nsfw content is not allowed.',
      };
    }
  }
  for (const p of CLIENT_MEDICAL_PATTERNS) {
    if (p.test(clean)) {
      return {
        allowed: false,
        reason: 'medical_claims',
        message: 'dangerous medical advice or cure claims are not allowed.',
      };
    }
  }
  return { allowed: true };
}

export async function moderateMessageText(
  text: string,
  context: ModerationContext,
): Promise<ModerationCheckResult> {
  const clean = text.trim();
  if (!clean) return { allowed: true };

  const localFirst = runLocalFallbackCheck(clean);
  if (!localFirst.allowed) {
    return localFirst;
  }

  try {
    const res = await fetch('/api/moderate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean.slice(0, 2500), context }),
    });
    if (!res.ok) {
      return localFirst;
    }
    const data = (await res.json()) as {
      allowed?: boolean;
      reason?: ModerationReason;
      message?: string;
    };
    if (data.allowed === false) {
      return {
        allowed: false,
        reason: data.reason || 'other',
        message:
          data.message || 'this message does not meet community guidelines and was not sent.',
      };
    }
    return { allowed: true };
  } catch {
    return localFirst;
  }
}
