import type { PipelineStatus } from '@/types/domain';

export const PIPELINE_STAGES: PipelineStatus[] = [
  'QUOTE',
  'ORDER',
  'ARTWORK',
  'PROOF',
  'PRODUCTION',
  'COMPLETED',
];

export const DIVISION_SLUGS = [
  'labels-stickers',
  'race-event-numbers',
  'mtb-boards',
  'stamps',
  'trophies',
  'laser-cut-work',
] as const;
