import { z } from 'zod';

/** Short uppercase reference codes: `ENG`, `HR-OPS`, `CASUAL`. */
export const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, 'At least 2 characters.')
  .max(20, 'At most 20 characters.')
  .regex(/^[A-Z0-9][A-Z0-9_-]*$/, 'Use letters, digits, dashes or underscores.');
