import { Check } from 'lucide-react';
import { PIPELINE_STAGES } from '@/constants/divisions';
import type { PipelineStatus } from '@/types/domain';

export function PipelineStepper({ current }: { current: PipelineStatus }) {
  const activeIdx = PIPELINE_STAGES.indexOf(current);

  return (
    <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {PIPELINE_STAGES.map((stage, idx) => {
        const done = idx < activeIdx || (current === 'COMPLETED' && idx === activeIdx);
        const isCurrent = idx === activeIdx && current !== 'COMPLETED';

        return (
          <li
            key={stage}
            className={`flex items-center gap-2 rounded-md border px-2.5 py-2 font-mono text-xs ${
              done
                ? 'border-forest/40 bg-forest/10 text-forest'
                : isCurrent
                ? 'border-copper-bright bg-copper-bright/10 text-obsidian font-semibold'
                : 'border-rule bg-white text-obsidian/50'
            }`}
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                done
                  ? 'bg-forest text-white'
                  : isCurrent
                  ? 'bg-copper-bright text-white'
                  : 'bg-stonebase text-obsidian/60'
              }`}
            >
              {done ? <Check className="h-3 w-3" /> : idx + 1}
            </span>
            <span className="truncate">{stage}</span>
          </li>
        );
      })}
    </ol>
  );
}
