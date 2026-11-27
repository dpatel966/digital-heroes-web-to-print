export const PIPELINE_STAGES = [
  'QUOTE',
  'ORDER',
  'ARTWORK',
  'PROOF',
  'PRODUCTION',
  'COMPLETED',
];

export const ALLOWED_PIPELINE_TRANSITIONS = {
  QUOTE: ['ORDER', 'ARTWORK', 'PROOF'],
  ORDER: ['ARTWORK', 'PROOF'],
  ARTWORK: ['PROOF', 'ORDER'],
  PROOF: ['ARTWORK', 'PRODUCTION'],
  PRODUCTION: ['COMPLETED', 'PROOF'],
  COMPLETED: ['PRODUCTION'],
};

export function isValidPipelineTransition(from, to) {
  if (from === to) return true;
  return ALLOWED_PIPELINE_TRANSITIONS[from]?.includes(to) ?? false;
}
