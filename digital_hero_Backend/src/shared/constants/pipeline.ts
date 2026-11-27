import type { PipelineStatus } from '../types/common.js';

export const PIPELINE_STAGES: PipelineStatus[] = [
  'QUOTE',
  'ORDER',
  'ARTWORK',
  'PROOF',
  'PRODUCTION',
  'COMPLETED',
];

export const ALLOWED_PIPELINE_TRANSITIONS: Record<PipelineStatus, PipelineStatus[]> = {
  QUOTE: ['ORDER', 'ARTWORK', 'PROOF'],
  ORDER: ['ARTWORK', 'PROOF'],
  ARTWORK: ['PROOF', 'ORDER'],
  PROOF: ['ARTWORK', 'PRODUCTION'],
  PRODUCTION: ['COMPLETED', 'PROOF'],
  COMPLETED: ['PRODUCTION'],
};

export function isValidPipelineTransition(from: PipelineStatus, to: PipelineStatus): boolean {
  if (from === to) return true;
  return ALLOWED_PIPELINE_TRANSITIONS[from]?.includes(to) ?? false;
}
