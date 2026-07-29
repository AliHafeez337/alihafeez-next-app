import {
  ALLOWED_ENTITIES,
  OFF_TOPIC_REPLY,
  UNSURE_REPLY,
} from '@/lib/agent/groundedFacts';
import { stripOffTopicCodeDump } from '@/lib/agent/sanitizeReply';

const UNIVERSITY_CLAIM_RE =
  /\b(?:University of [A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}|[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2}\s+University)\b/g;

const INSTITUTE_CLAIM_RE =
  /\b(?:[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,4}\s+(?:Institute|College|Academy|Polytechnic))\b/g;

const WORKED_AT_RE =
  /\b(?:worked at|work at|joined|employed (?:at|by))\s+([A-Z][A-Za-z0-9&.\-]+(?:\s+[A-Z][A-Za-z0-9&.\-]+){0,4})/g;

function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isAllowedEntity(name, groundNorm) {
  const n = normalize(name);
  if (!n || n.length < 3) return true;

  if (ALLOWED_ENTITIES.some((e) => n.includes(e) || e.includes(n))) {
    return true;
  }

  if (groundNorm.includes(n)) return true;

  const tokens = n.split(' ').filter((t) => t.length > 3);
  if (tokens.length >= 2 && tokens.every((t) => groundNorm.includes(t))) {
    return true;
  }

  return false;
}

function collectInstitutionClaims(text) {
  const claims = [];
  let match;
  UNIVERSITY_CLAIM_RE.lastIndex = 0;
  while ((match = UNIVERSITY_CLAIM_RE.exec(text))) {
    claims.push(match[0]);
  }
  INSTITUTE_CLAIM_RE.lastIndex = 0;
  while ((match = INSTITUTE_CLAIM_RE.exec(text))) {
    claims.push(match[0]);
  }
  return claims;
}

function collectEmployerClaims(text) {
  const claims = [];
  let match;
  WORKED_AT_RE.lastIndex = 0;
  while ((match = WORKED_AT_RE.exec(text))) {
    claims.push(match[1]);
  }
  return claims;
}

/**
 * Post-LLM guard: reject replies that invent universities/employers or dump tutorial code.
 * Returns { ok, reply }.
 */
export function verifyGroundedReply(reply, { contextText = '', lockedFacts = '' } = {}) {
  if (!reply || typeof reply !== 'string') {
    return { ok: false, reply: UNSURE_REPLY };
  }

  const text = stripOffTopicCodeDump(reply);
  if (
    text.includes('not coding homework') ||
    text.includes('general tutorials')
  ) {
    return { ok: false, reply: OFF_TOPIC_REPLY };
  }

  const groundNorm = normalize(`${lockedFacts}\n${contextText}`);

  const badInstitutions = collectInstitutionClaims(text).filter(
    (name) => !isAllowedEntity(name, groundNorm)
  );
  if (badInstitutions.length) {
    return {
      ok: false,
      reply: UNSURE_REPLY,
      reason: 'unknown_institution',
      badInstitutions,
    };
  }

  const badEmployers = collectEmployerClaims(text).filter(
    (name) => !isAllowedEntity(name, groundNorm)
  );
  if (badEmployers.length) {
    return {
      ok: false,
      reply: UNSURE_REPLY,
      reason: 'unknown_employer',
      badEmployers,
    };
  }

  const bannedLoose = [
    'edinburgh',
    'sergota',
    'oxford',
    'cambridge',
    'harvard',
    'stanford',
    'yale',
    'berkeley',
  ];
  const replyNorm = normalize(text);
  for (const banned of bannedLoose) {
    if (replyNorm.includes(banned) && !groundNorm.includes(banned)) {
      return { ok: false, reply: UNSURE_REPLY, reason: 'banned_name', banned };
    }
  }

  // Whole-word only — avoid matching "mitigation" / "submit"
  if (/\bmit\b/i.test(text) && !/\bmit\b/i.test(`${lockedFacts}\n${contextText}`)) {
    return { ok: false, reply: UNSURE_REPLY, reason: 'banned_name', banned: 'mit' };
  }

  return { ok: true, reply: text };
}
