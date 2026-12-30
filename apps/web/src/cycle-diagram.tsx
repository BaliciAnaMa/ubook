import { useId } from 'react';

export function CycleDiagram({ count = 3, current, materials }: { count?: number; current?: number; materials?: string[] }) {
  const arrow = useId();
  const points = count === 2 ? [[74, 83], [286, 83]] : [[180, 44], [294, 127], [66, 127]];
  const arrows = count === 2
    ? ['M111 68 Q180 13 249 68', 'M249 99 Q180 154 111 99']
    : ['M216 43 Q270 50 284 88', 'M258 139 Q180 183 102 139', 'M76 88 Q90 50 144 43'];
  return <figure className="cycle-figure">
    <svg viewBox="0 0 360 176" width="360" height="176" role="img" aria-label={count === 2 ? 'Doi studenți își oferă materiale reciproc' : 'Trei studenți oferă materiale în ordine, iar ultimul trimite primului'} className="cycle-art">
      <defs><marker id={arrow} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
        <path d="M0 0 6 3 0 6Z" fill="var(--action)" />
      </marker></defs>
      {arrows.map((path, index) => <path d={path} key={index} fill="none" stroke="var(--action)" strokeWidth="2" strokeLinecap="round" markerEnd={'url(#' + arrow + ')'} />)}
      {points.map(([x, y], index) => <g key={index} transform={`translate(${x} ${y})`}>
        <circle r="30" fill={index === current ? 'var(--action)' : 'var(--surface)'} stroke="var(--action)" strokeWidth={index === current ? 2 : 1} />
        <g fill="none" stroke={index === current ? 'var(--on-action)' : 'var(--action)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cy="-8" r="6" /><path d="M-12 9q12-16 24 0M-13 13l13 4 13-4v9l-13 3-13-3zM0 17v8" />
        </g>
        <text x="0" y="-17" fontSize="10" fontWeight="700" textAnchor="middle" fill={index === current ? 'var(--on-action)' : 'var(--action)'}>{index === current ? 'Tu' : index + 1}</text>
      </g>)}
    </svg>
    {materials && <figcaption><ol className="plain-list cycle-legs">
      {materials.map((title, index) => <li key={index}><strong>{index === current ? 'Tu' : 'Studentul ' + (index + 1)}</strong> → {(index + 1) % materials.length === current ? 'tu' : 'studentul ' + ((index + 1) % materials.length + 1)} <span>{title}</span></li>)}
    </ol></figcaption>}
  </figure>;
}
