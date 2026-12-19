import type { calculateDeterministicPK } from '../../utils/clinicalMath';

type Model = ReturnType<typeof calculateDeterministicPK>;

export function ConcentrationProfile({ model, comparison, comparisonLabel = 'baseline' }: {
  model: Model;
  comparison?: Model;
  comparisonLabel?: string;
}) {
  const activePeak = model.peakSteadyStateCss;
  const baselinePeak = comparison?.peakSteadyStateCss;
  const scaleMax = Math.max(0.001, activePeak, ...(model.oralProfile ?? []),
    ...(comparison ? comparison.oralProfile ?? [] : []));
  const profilePath = (profile: number[] = []) => profile.map((value, i) =>
    (i ? 'L' : 'M') + (680 * i / (profile.length - 1)) + ' ' + (115 - 110 * value / scaleMax)
  ).join(' ');

  return (
  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-200" data-testid="twin-profile">
    <div className="flex flex-wrap justify-between gap-2">
      <strong>Peak {activePeak} mcg/mL</strong>
      <span>Trough {model.troughSteadyStateCss} mcg/mL</span>
      {comparison && <span>Dashed {comparisonLabel} · Peak {baselinePeak} mcg/mL</span>}
    </div>
    {model.oralProfile && <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2">
      <span>{scaleMax.toPrecision(3)} mcg/mL</span>
      <svg role="img" aria-label="Predicted steady-state concentration over 36 hours" viewBox="0 0 680 120" preserveAspectRatio="none" className="w-full h-40">
        <path d="M0 5H680 M0 60H680 M0 115H680" stroke="#94a3b8" opacity=".45" />
        {comparison && <path d={profilePath(comparison.oralProfile)} stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" fill="none" />}
        <path d={profilePath(model.oralProfile)} stroke="#0d9488" strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke"/>
      </svg>
      <div className="flex justify-between"><span>0h</span><span>12h</span><span>24h</span><span>36h</span></div>
    </div>}
  </div>
  );
}
