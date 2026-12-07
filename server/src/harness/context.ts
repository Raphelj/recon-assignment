import { NORTHWIND_PAGES } from '../data/northwind.js';
import type { EvaluationInput, NorthwindPage } from './types.js';

/**
 * Retrieves the most relevant Northwind internal pages for a given query/context.
 */
export function retrieveNorthwindContext(input: EvaluationInput): NorthwindPage[] {
  const haystack = [
    input.query,
    input.context ?? '',
    input.dayOfWeek ?? '',
    input.role ?? ''
  ]
    .join(' ')
    .toLowerCase();

  const scored = NORTHWIND_PAGES.map((page) => {
    let score = 0;

    for (const tag of page.tags) {
      if (haystack.includes(tag.toLowerCase())) {
        score += 3;
      }
    }

    const titleWords = page.title.toLowerCase().split(/\s+/);
    for (const word of titleWords) {
      if (word.length > 3 && haystack.includes(word)) {
        score += 1;
      }
    }

    // Ensure on-call rotation is surfaced whenever release/friday/deploy comes up
    if (
      page.id === 'nw-oncall-rotation' &&
      (haystack.includes('release') ||
        haystack.includes('deploy') ||
        haystack.includes('friday') ||
        haystack.includes('merge'))
    ) {
      score += 2;
    }

    return { page, score };
  });

  const matched = scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.page);

  if (matched.length === 0) {
    // Always ground general engineering questions in Northwind's AI usage guidelines
    return NORTHWIND_PAGES.filter((p) => p.id === 'nw-ai-guidelines');
  }

  return matched;
}
