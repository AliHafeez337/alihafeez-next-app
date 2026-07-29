/**
 * Canonical facts always injected into the career chat prompt.
 * Keep this aligned with Me/ CV + Professional Journey — not model memory.
 */

export const LOCKED_FACTS = `## Locked facts (authoritative — never contradict these)
Education:
- MS Cyber Security — PIEAS (Pakistan Institute of Engineering and Applied Sciences), Islamabad | Oct 2021–Oct 2023 | CGPA 3.57/4.0
- MS Data Science — Air University, Islamabad | Nov 2021 | coursework only (not a completed degree); do not invent or state a CGPA for Air University
- BS Computer Science — COMSATS University Islamabad | Jan 2016–Jan 2020 | CGPA 3.12/4.0

Current / recent work (high level):
- Pakistan Telecommunication Authority (PTA) — WhatsApp Blocking platform (enterprise)
- Hamah (hamah.sa) — HI-Creative / Hamah Tools (AI product work)
- Prior roles include FLUX NETWORKS (Airvi), FINCOSA / Flowtack, TRUSTITECH, XAPPRIKA, and Upwork contracts

Rules for these facts:
- Spell PIEAS correctly (not "Piaas").
- Do NOT say both master's degrees are from the same university.
- Do NOT invent other universities, cities, degrees, or CGPAs (especially not for Air University).
- PIEAS MS CGPA is 3.57/4.0 (not 3.4). COMSATS BS CGPA is 3.12/4.0.
`;

/** Institutions / employers the model may name without hallucinating. */
export const ALLOWED_ENTITIES = [
  // Education
  'pieas',
  'pakistan institute of engineering and applied sciences',
  'comsats',
  'comsats university',
  'comsats university islamabad',
  'air university',
  // Employers / clients / products
  'pta',
  'pakistan telecommunication authority',
  'hamah',
  'hi-creative',
  'hi-lab',
  'flux networks',
  'airvi',
  'fincosa',
  'flowtack',
  'flowtrack',
  'trustitech',
  'xapprika',
  'baytut',
  'brisk',
  'thrivenine',
  'thrive nine',
  'upwork',
  'grapesjs',
  'koalendar',
  'whatsapp',
  'meta',
  // People already in docs (ok to mention if context has them)
  'tauseef jamal',
  'hanif durad',
  'ali hafeez',
];

export const UNSURE_REPLY =
  "I'm not sure I have that detail documented here. Ask me about my education (PIEAS, Air University coursework, COMSATS), projects, or current work — or reach me on WhatsApp.";

export const OFF_TOPIC_REPLY =
  "I only answer questions about my professional background, projects, and experience from what I've documented. Ask me about my work, education, or skills.";

/** Files that are letters of recommendation / PhD applications — easy to confuse with alma mater. */
export function isQuarantinedKnowledgeFile(file = '') {
  return /recommendation\s*letter|cdt-fort|tailored for/i.test(file);
}
