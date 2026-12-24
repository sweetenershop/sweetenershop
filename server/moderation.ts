import { GoogleGenAI } from '@google/genai';

export type ModerationContext = 'post' | 'reply' | 'direct_message';

export type ModerationReason =
  | 'links_or_spam'
  | 'harassment_or_harm'
  | 'explicit_content'
  | 'medical_claims'
  | 'privacy_or_doxxing'
  | 'impersonation'
  | 'other';

export interface ServerModerationVerdict {
  allowed: boolean;
  reason?: ModerationReason;
  message?: string;
}

const URL_OR_SPAM_PATTERNS: RegExp[] = [
  /https?:\/\/\S+/i,
  /\bwww\.\S+/i,
  /\b(?:bit\.ly|tinyurl\.com|t\.me|discord\.gg|linktr\.ee|beacons\.ai|stan\.store)\/\S*/i,
  /\b[a-z0-9-]{2,}\.(?:com|net|org|xyz|shop|store|link|info)(?:\/\S*|\b)/i,
  /\b[a-z0-9-]{2,}\.(?:io|co|me|gg|ly)\/\S+/i,
  /\b(?:dm\s+me\s+for\s+(?:promo|discount|free\s+money|crypto)|use\s+(?:my\s+)?promo\s*code|buy\s+followers|cashapp\s+me|venmo\s+me)\b/i,
];

const HARASSMENT_OR_HARM_PATTERNS: RegExp[] = [
  /\b(?:kys|kill\s+yourself|go\s+die|neck\s+yourself|end\s+your\s+life|cut\s+yourself)\b/i,
  /\b(?:you(?:'re|\s+are)?\s+(?:so\s+)?(?:ugly|worthless|pathetic|disgusting|stupid|dumb|fatass))\b/i,
  /\b(?:n+i+g+g+(?:e+r+|a+)|f+a+g+g*(?:o+t+)?|r+e+t+a+r+d+(?:e+d+)?|tr+a+n+n+y+|k+i+k+e+|c+h+i+n+k+|s+p+i+c+)\b/i,
];

const EXPLICIT_CONTENT_PATTERNS: RegExp[] = [
  /\b(?:onlyfans|nudes?|dick\s*pic|send\s+nudes|porn(?:ography)?|hentai|sext(?:ing)?|cum\s+shot|blowjob|handjob)\b/i,
];

const MEDICAL_CLAIM_PATTERNS: RegExp[] = [
  /\b(?:stop\s+taking\s+(?:your\s+)?(?:meds|medication|insulin|prescription|chemo)|cure[sd]?\s+(?:cancer|diabetes|epilepsy|schizophrenia)|replace[sd]?\s+(?:chemotherapy|insulin|doctors?))\b/i,
];

const PRIVACY_DOXXING_PATTERNS: RegExp[] = [
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\b(?:\d[ -]*?){15,16}\b/,
  /\b(?:here(?:'s|\s+is)\s+(?:their|her|his)\s+(?:address|phone\s+number|ssn|real\s+name)|do+xx+(?:ed|ing)?\s+(?:you|them|her|him))\b/i,
];

export function checkDeterministicModeration(
  rawText: string,
  _context: ModerationContext,
): ServerModerationVerdict {
  const text = rawText.trim();
  if (!text) {
    return { allowed: true };
  }

  for (const pattern of URL_OR_SPAM_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'links_or_spam',
        message: 'external links, outside handles, and promotional spam are not allowed.',
      };
    }
  }

  for (const pattern of HARASSMENT_OR_HARM_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'harassment_or_harm',
        message: 'harassment, hate speech, slurs, or harmful messages are not allowed.',
      };
    }
  }

  for (const pattern of EXPLICIT_CONTENT_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'explicit_content',
        message: 'explicit or nsfw content is not allowed.',
      };
    }
  }

  for (const pattern of MEDICAL_CLAIM_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'medical_claims',
        message: 'dangerous medical advice or cure claims are not allowed.',
      };
    }
  }

  for (const pattern of PRIVACY_DOXXING_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'privacy_or_doxxing',
        message: 'sharing sensitive personal info or doxxing is not allowed.',
      };
    }
  }

  return { allowed: true };
}

let cachedAiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAiClient;
}

const VALID_REASONS = new Set<ModerationReason>([
  'links_or_spam',
  'harassment_or_harm',
  'explicit_content',
  'medical_claims',
  'privacy_or_doxxing',
  'impersonation',
  'other',
]);

export async function moderateUserText(
  text: string,
  context: ModerationContext,
): Promise<ServerModerationVerdict> {
  const deterministic = checkDeterministicModeration(text, context);
  if (!deterministic.allowed) {
    return deterministic;
  }

  const ai = getGeminiClient();
  if (!ai || text.trim().length < 6) {
    return { allowed: true };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    const interactionPromise = ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are a community safety moderator for a gentle subliminal & mindset journaling app called sweetener. Allow normal personal reflections, appearance/confidence goals, mindset shifts, friendly questions, and ordinary greetings. Block ONLY clear violations of the rules: (1) external links/promo spam, (2) harassment, bullying, body-shaming, hate speech, threats, or self-harm encouragement, (3) explicit/NSFW sexual content, (4) diagnosing illnesses or telling users to stop medical treatment, (5) doxxing or sharing private contact details, (6) impersonation. Respond only in JSON matching the schema.',
      input: `Context: ${context}\nMessage:\n${text.slice(0, 1500)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            allowed: { type: 'boolean' },
            reason: {
              type: 'string',
              enum: [
                'links_or_spam',
                'harassment_or_harm',
                'explicit_content',
                'medical_claims',
                'privacy_or_doxxing',
                'impersonation',
                'other',
              ],
            },
            message: { type: 'string' },
          },
          required: ['allowed'],
        },
      },
    });

    const timeoutPromise = new Promise<null>((resolve) => {
      controller.signal.addEventListener('abort', () => resolve(null), { once: true });
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]);
    clearTimeout(timer);

    const rawJson = interaction?.output_text?.trim();
    if (!rawJson) {
      return { allowed: true };
    }

    const parsed = JSON.parse(rawJson) as {
      allowed?: unknown;
      reason?: unknown;
      message?: unknown;
    };

    if (parsed.allowed === false) {
      const reason =
        typeof parsed.reason === 'string' && VALID_REASONS.has(parsed.reason as ModerationReason)
          ? (parsed.reason as ModerationReason)
          : 'other';
      const msg =
        typeof parsed.message === 'string' && parsed.message.trim()
          ? parsed.message.trim().slice(0, 180).toLowerCase()
          : 'this message violates community guidelines and was not sent.';
      return { allowed: false, reason, message: msg };
    }

    return { allowed: true };
  } catch (err) {
    console.warn('AI moderation fallback to deterministic checks:', err);
    return { allowed: true };
  }
}
