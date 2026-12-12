import { describe, expect, it } from 'vitest';
import { evaluateFormula, formulaShows } from './formula';
import { EXAMPLE_STATS, presetSlides, slideVisible } from './blocks';
import { DEFAULT_SETTINGS } from './index';

const vars = { n: '1,234', top: '4', item: 'Spinning', none: '', amount: '€1,648.55' };

describe('formula', () => {
  it('does maths and comparisons with variables', () => {
    expect(evaluateFormula('{n} <= 10', vars)).toBe(false);
    expect(evaluateFormula('{n} + 10 == 1244', vars)).toBe(true);
    expect(evaluateFormula('{top}+10 == 99/53 + {top}', vars)).toBe(false);
    expect(evaluateFormula('(2 + 3) * 2 % 4', vars)).toBe(2);
    expect(evaluateFormula('{amount} > 1000 && !({top} > 10)', vars)).toBe(true);
    expect(evaluateFormula('-{top} < 0 || 0', vars)).toBe(true);
  });
  it('compares text', () => {
    expect(evaluateFormula('{item} == "Spinning"', vars)).toBe(true);
    expect(evaluateFormula("{none} != ''", vars)).toBe(false);
    expect(evaluateFormula('{item} = "Yoga"', vars)).toBe(false);
  });
  it('reports errors and fails open', () => {
    expect(() => evaluateFormula('{n} >', vars)).toThrow();
    expect(() => evaluateFormula('{missing} > 1', vars)).toThrow(/missing/);
    expect(() => evaluateFormula('alert(1)', vars)).toThrow();
    expect(formulaShows('{n} >', vars)).toBe(true);
  });
  it('preset conditions match the old show rules', () => {
    const slides = presetSlides(DEFAULT_SETTINGS);
    const low = { ...EXAMPLE_STATS, count: 3, lowActivity: true, topItem: null, topPercent: 80 };
    const lowVars = { n: '3', top: '80', item: '' };
    const topVars = { n: '118', top: '4', item: 'Spinning' };
    for (const slide of slides.filter((entry) => entry.when)) {
      expect(slideVisible(slide, EXAMPLE_STATS, topVars)).toBe(true);
      expect(slideVisible(slide, low, lowVars)).toBe(false);
    }
  });
});
