import { describe, expect, it } from 'vitest';
import { isValidPipelineTransition, PIPELINE_STAGES } from '../../src/shared/constants/pipeline.js';

describe('Pipeline Status Transitions & Approval Gate Rules', () => {
  it('contains exact 6 PRD stages', () => {
    expect(PIPELINE_STAGES).toEqual([
      'QUOTE',
      'ORDER',
      'ARTWORK',
      'PROOF',
      'PRODUCTION',
      'COMPLETED',
    ]);
  });

  it('blocks illegal skip directly from QUOTE to COMPLETED', () => {
    expect(isValidPipelineTransition('QUOTE', 'COMPLETED')).toBe(false);
    expect(isValidPipelineTransition('ORDER', 'PRODUCTION')).toBe(false);
  });

  it('allows valid forward and revision transitions', () => {
    expect(isValidPipelineTransition('QUOTE', 'ORDER')).toBe(true);
    expect(isValidPipelineTransition('PROOF', 'ARTWORK')).toBe(true);
    expect(isValidPipelineTransition('PROOF', 'PRODUCTION')).toBe(true);
    expect(isValidPipelineTransition('PRODUCTION', 'COMPLETED')).toBe(true);
  });
});
