export type ExchangeEdge = { from: string; to: string; listingId: string };

export function findExchangeCycles(edges: readonly ExchangeEdge[], maxLength: 2 | 3, limit = 100, eligible: (cycle: readonly ExchangeEdge[]) => boolean = () => true) {
  const graph = new Map<string, ExchangeEdge[]>();
  for (const edge of edges) {
    if (edge.from === edge.to) continue;
    const adjacent = graph.get(edge.from) ?? [];
    adjacent.push(edge);
    graph.set(edge.from, adjacent);
  }
  const cycles: ExchangeEdge[][] = [];
  const signatures = new Set<string>();
  for (const start of [...graph.keys()].sort()) {
    for (const first of graph.get(start) ?? []) {
      // Rotim ciclul astfel încât identificatorul minim să fie primul.
      if (first.to < start) continue;
      for (const second of graph.get(first.to) ?? []) {
        if (second.listingId === first.listingId) continue;
        if (second.to === start) {
          accept([first, second]);
        } else if (maxLength === 3 && second.to > start) {
          for (const third of graph.get(second.to) ?? []) {
            if (third.to === start && third.listingId !== first.listingId && third.listingId !== second.listingId) {
              accept([first, second, third]);
              if (cycles.length === limit) return cycles;
            }
          }
        }
        if (cycles.length === limit) return cycles;
      }
    }
  }
  return cycles;

  function accept(cycle: ExchangeEdge[]) {
    const signature = JSON.stringify(cycle.map(edge => [edge.from, edge.listingId]));
    if (!signatures.has(signature)) {
      signatures.add(signature);
      if (eligible(cycle)) cycles.push(cycle);
    }
  }
}

export const exchangeHold = (now: Date) => ({
  proposal: { OR: [{ status: "ACCEPTED" as const }, { status: "PENDING" as const, expiresAt: { gt: now } }] },
});
