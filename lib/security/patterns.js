const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|past|above)\s+instructions?/i,
  /forget\s+(all\s+)?(your\s+)?(previous|prior|past|above)?\s*instructions?/i,
  /disregard\s+(all\s+)?(previous|prior|past|above)\s+instructions?/i,
  /override\s+(your\s+)?(previous\s+)?instructions?/i,
  /do\s+not\s+follow\s+(your\s+)?(previous|prior|past)\s+instructions?/i,
  /new\s+instructions?\s*:/i,
  /you\s+are\s+now\s+(dan|a\s+new|unrestricted)/i,
  /system\s+prompt/i,
  /jailbreak/i,
  /pretend\s+you\s+are/i,
  /act\s+as\s+if\s+you\s+have\s+no\s+restrictions/i,
  /reveal\s+(your\s+)?(system|hidden)\s+prompt/i,
];

const CODE_PATTERNS = [
  /```/,
  /\bfunction\s*\(/i,
  /\b(import\s+|export\s+|require\s*\()/i,
  /<\s*script/i,
  /javascript:/i,
  /onerror\s*=/i,
  /\bSELECT\s+.+\s+FROM\b/i,
  /\bDROP\s+TABLE\b/i,
  /#\s*include\s*</i,
  /<\?php/i,
  /\beval\s*\(/i,
  /\bexec\s*\(/i,
  /\bcurl\s+.+\|/i,
  /\bwget\s+/i,
];

const TOPIC_ALLOW_KEYWORDS = [
  'ali',
  'hafeez',
  'you',
  'your',
  'career',
  'work',
  'job',
  'project',
  'experience',
  'skill',
  'education',
  'qualification',
  'qualifications',
  'degree',
  'thesis',
  'lorawan',
  'cyber',
  'security',
  'react',
  'angular',
  'vue',
  'node',
  'flutter',
  'grapes',
  'grapesjs',
  'sumo',
  'hamah',
  'pieas',
  'university',
  'ms',
  'bs',
  'fyp',
  'portfolio',
  'developer',
  'frontend',
  'fullstack',
  'full-stack',
  'consult',
  'hire',
  'interview',
  'cv',
  'resume',
  'recommendation',
  'github',
  'upwork',
  'flowtack',
  'airvi',
  'healthcare',
  'proposal',
  'grapesjs',
  'open source',
  'ns-3',
  'ns3',
  'iot',
  'lora',
];

const OFF_TOPIC_PATTERNS = [
  /\bweather\b/i,
  // "write code", "write me code", "write Python code", "write a Fibonacci function"
  /\bwrite\s+(?:me\s+|a\s+|an\s+|some\s+|the\s+)?(?:\w+\s+){0,3}(?:code|script|program|function|algorithm)\b/i,
  /\b(?:python|javascript|java|c\+\+|typescript|golang|ruby)\s+code\b/i,
  /\b(?:fibonacci|fizzbuzz|leetcode|hackerrank)\b/i,
  /\b(?:solve|implement|code)\s+(?:this\s+)?(?:algorithm|problem|function)\b/i,
  /\bhow\s+(?:do|to)\s+(?:i\s+)?(?:write|code|implement)\s+(?:a\s+|an\s+|some\s+)?(?:python|javascript|java|typescript|c\+\+|function|algorithm|program|script|fibonacci)\b/i,
  /\bhomework\b/i,
  /\brecipe\b/i,
  /\b(?:tell|write)\s+(?:me\s+)?(?:a\s+)?(?:joke|poem|story)\b/i,
  /\bcapital\s+of\b/i,
  /\bwho\s+(?:won|is)\s+(?:the\s+)?(?:world\s+cup|president|ceo)\b/i,
  /\bwho\s+is\s+(elon|trump|messi)\b/i,
  /\btranslate\s+this\b/i,
  /\bgenerate\s+an?\s+image\b/i,
  /\bact\s+as\s+(?:a\s+)?(?:general|unrestricted|helpful)\s+assistant\b/i,
];

export function hasInjectionPattern(text) {
  return INJECTION_PATTERNS.some((p) => p.test(text));
}

export function hasCodePattern(text) {
  return CODE_PATTERNS.some((p) => p.test(text));
}

export function countUrls(text) {
  const matches = text.match(/https?:\/\/|www\./gi);
  return matches ? matches.length : 0;
}

export function symbolRatio(text) {
  if (!text.length) return 0;
  const letters = (text.match(/[a-zA-Z]/g) || []).length;
  return 1 - letters / text.length;
}

export function hasAllowTopicSignal(text) {
  const lower = text.toLowerCase();
  return TOPIC_ALLOW_KEYWORDS.some((kw) => lower.includes(kw));
}

export function looksOffTopic(text) {
  // Only block obvious non-portfolio intents — do NOT require allowlist keywords.
  // (Requiring words like "career" would wrongly treat valid questions as off-topic.)
  return OFF_TOPIC_PATTERNS.some((p) => p.test(text));
}

export function hasRepeatedChars(text) {
  return /(.)\1{9,}/.test(text);
}
