
export function MatchScoreBadge({ score }: {score: number;}) {
  const color = score >= 80 ? '#3F7D53' : score >= 60 ? '#B8860B' : '#8A8175';
  const circumference = 2 * Math.PI * 15;
  const offset = circumference * (1 - score / 100);

  return (
    <div className="flex items-center gap-2 rounded-full bg-white/95 py-1 pl-1 pr-3 shadow-soft">
      <svg width="32" height="32" viewBox="0 0 36 36" className="-rotate-90">
        <circle cx="18" cy="18" r="15" fill="none" stroke="#E7DFD1" strokeWidth="4" />
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset} />
        
      </svg>
      <span className="text-xs font-semibold text-ink">{score}% match</span>
    </div>);

}