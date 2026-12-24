interface ScorePoint {
  score: number
  created_at: string
}

interface VoiceScoreTrendChartProps {
  points: ScorePoint[]  // oldest first
}

function formatShort(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

// Voice match score (0 to 100) over time. The SVG stretches to fit
// (preserveAspectRatio="none" with non-scaling strokes); labels are HTML so
// they stay undistorted.
export default function VoiceScoreTrendChart({ points }: VoiceScoreTrendChartProps) {
  if (points.length < 2) return null

  const width = 560
  const height = 120
  const padX = 4
  const padY = 6
  const innerW = width - padX * 2
  const innerH = height - padY * 2

  const stepX = innerW / (points.length - 1)
  const yFor = (score: number) => padY + (1 - score / 100) * innerH

  const coords = points.map((p, i) => ({
    x: padX + i * stepX,
    y: yFor(p.score),
  }))

  const linePoints = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')

  const areaPoints =
    `${padX},${padY + innerH} ` +
    linePoints +
    ` ${padX + innerW},${padY + innerH}`

  const grid = [25, 50, 75]

  const first = coords[0]
  const last = coords[coords.length - 1]
  const firstPoint = points[0]
  const lastPoint = points[points.length - 1]

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="block w-full h-[100px] sm:h-[120px] text-txt"
        aria-label="Voice match score over time"
      >
        {grid.map(g => (
          <line
            key={g}
            x1={padX}
            x2={padX + innerW}
            y1={yFor(g)}
            y2={yFor(g)}
            stroke="currentColor"
            strokeWidth={0.5}
            vectorEffect="non-scaling-stroke"
            className="text-txt/10 dark:text-txt/[0.06]"
            strokeDasharray="2 3"
          />
        ))}

        <polygon
          points={areaPoints}
          fill="currentColor"
          fillOpacity={0.08}
        />

        <polyline
          points={linePoints}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        <circle cx={first.x} cy={first.y} r={3} fill="currentColor" vectorEffect="non-scaling-stroke" />
        <circle cx={last.x} cy={last.y} r={3.5} fill="currentColor" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="flex items-center justify-between mt-1.5">
        <span className="font-sans text-caption text-muted tabular-nums">
          {formatShort(firstPoint.created_at)} · {firstPoint.score}%
        </span>
        <span className="font-sans text-caption text-txt tabular-nums">
          {formatShort(lastPoint.created_at)} · {lastPoint.score}%
        </span>
      </div>
    </div>
  )
}
