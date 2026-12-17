/**
 * Greek-aware uppercasing.
 *
 * Greek orthography drops the tonos (and other accents) when a word is written in
 * capitals: «Εύκολη Πρόσβαση» → «ΕΥΚΟΛΗ ΠΡΟΣΒΑΣΗ», never «ΕΎΚΟΛΗ ΠΡΌΣΒΑΣΗ».
 * Plain `toUpperCase()` (and CSS `text-transform: uppercase` on pages that are not
 * `lang="el"`) keeps the accents, so every uppercase string goes through here.
 *
 * Rules applied:
 *  - tonos / oxia / varia / perispomeni / breathings on Greek letters are removed;
 *  - the dialytika is kept (ϊ → Ϊ, ΐ → Ϊ);
 *  - an accent on the first vowel of a would-be diphthong becomes a dialytika on
 *    the second (τσάι → ΤΣΑΪ, ρολόι → ΡΟΛΟΪ, άυλος → ΑΫΛΟΣ);
 *  - accents on non-Greek letters (é, ü …) are left untouched.
 */

// Combining marks that disappear in Greek capitals.
const GREEK_ACCENTS = '̀́͂̓̔̓';
const ACCENT_AFTER_GREEK = new RegExp(`(\\p{Script=Greek}[\\u0308\\u0345]?)[${GREEK_ACCENTS}]+`, 'gu');
// Accented α/ε/ο/υ followed by an unaccented ι/υ → the second vowel takes a dialytika.
const ACCENTED_DIPHTHONG = new RegExp(`([αεουΑΕΟΥ])[\\u0301\\u0300\\u0342]([ιυΙΥ])(?![\\u0300-\\u036f])`, 'gu');

/** Removes accents from Greek letters only (keeps case and dialytika). */
export function stripGreekAccents(input: string): string {
  if (!input) return input;
  return input
    .normalize('NFD')
    .replace(ACCENTED_DIPHTHONG, '$1$2̈')
    .replace(ACCENT_AFTER_GREEK, '$1')
    .normalize('NFC');
}

/** Uppercases a string the Greek way: no accented capitals. */
export function toUpperGreek(input: string | null | undefined): string {
  if (input == null) return '';
  return stripGreekAccents(String(input)).toUpperCase().normalize('NFC');
}

/** Short alias for use in JSX: `{upper(t('key', 'Fallback'))}`. */
export const upper = toUpperGreek;

import { Children, type ReactNode } from 'react';

/** Uppercases the text parts of React children (nested elements are left as they are). */
export function upperNode(node: ReactNode): ReactNode {
  if (typeof node === 'string') return toUpperGreek(node);
  if (typeof node === 'number' || node == null || typeof node === 'boolean') return node;
  return Children.map(node, (child) => (typeof child === 'string' ? toUpperGreek(child) : child));
}
