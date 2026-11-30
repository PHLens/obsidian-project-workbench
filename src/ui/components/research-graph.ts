import type { ResearchHistoryModel, ResearchHistoryNode } from '../../model/research-history';
import { RESEARCH_DECISIONS } from '../../model/research-reasoning';
export function renderResearchGraph(container: HTMLElement, model: ResearchHistoryModel, nodes: ResearchHistoryNode[], selected: string, zoom: number, mode: 'graph' | 'list', select: (key: string) => void): { select(key: string): void; dispose(): void } {
  const viewport = container.createDiv({ cls: 'rw-history-viewport' });
  const canvas = viewport.createDiv({ cls: 'rw-history-canvas' }); canvas.dataset.mode = mode; canvas.style.setProperty('--rw-history-zoom', String(zoom));
  const svg = canvas.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.classList.add('rw-history-edges'); svg.setAttribute('aria-hidden', 'true'); canvas.append(svg);
  const defs = canvas.ownerDocument.createElementNS(svg.namespaceURI, 'defs'); const marker = canvas.ownerDocument.createElementNS(svg.namespaceURI, 'marker');
  const markerId = 'rw-arrow-' + Math.random().toString(36).slice(2); marker.setAttribute('id', markerId); marker.setAttribute('viewBox', '0 0 10 10'); marker.setAttribute('refX', '9'); marker.setAttribute('refY', '5'); marker.setAttribute('markerWidth', '7'); marker.setAttribute('markerHeight', '7'); marker.setAttribute('orient', 'auto-start-reverse');
  const arrow = canvas.ownerDocument.createElementNS(svg.namespaceURI, 'path'); arrow.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z'); marker.append(arrow); defs.append(marker); svg.append(defs);
  const buttons = new Map<string, HTMLButtonElement>();
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index], record = node.record;
    const button = canvas.createEl('button', { cls: 'rw-history-node', type: 'button' }); button.dataset.recordKey = node.key; button.dataset.legacy = String(!node.eligibleParent);
    button.style.gridRow = String(index + 1); button.style.gridColumn = mode === 'list' ? '1' : String(node.lane + 1); button.setAttribute('aria-pressed', String(node.key === selected));
    button.createEl('small', { cls: 'rw-muted', text: [record.date ?? '日期待确认', record.time].filter(Boolean).join(' · ') });
    button.createEl('strong', { text: record.title }); button.createSpan({ cls: 'rw-history-decision', text: RESEARCH_DECISIONS[record.reasoning?.decision ?? 'uncertain'] });
    if (node.missing.length) button.createEl('small', { cls: 'rw-history-missing', text: '待补：' + node.missing.join('、') });
    button.onclick = () => select(node.key); buttons.set(node.key, button);
  }
  let frame: number | undefined, disposed = false;
  const paths = new Map<string, SVGPathElement>();
  const visibleEdges = model.edges.filter(edge => buttons.has(edge.from) && buttons.has(edge.to));
  for (const edge of visibleEdges) {
    const path = canvas.ownerDocument.createElementNS(svg.namespaceURI, 'path') as SVGPathElement; path.dataset.historyEdge = ''; path.dataset.from = edge.from; path.dataset.to = edge.to; path.setAttribute('marker-end', 'url(#' + markerId + ')'); svg.append(path); paths.set(edge.from + '→' + edge.to, path);
  }
  let current = selected;
  const labels: SVGTextElement[] = [];
  const draw = () => {
    frame = undefined; if (disposed) return; labels.splice(0).forEach(label => label.remove());
    const base = canvas.getBoundingClientRect(); svg.setAttribute('width', String(canvas.scrollWidth)); svg.setAttribute('height', String(canvas.scrollHeight));
    for (const edge of visibleEdges) {
      const path = paths.get(edge.from + '→' + edge.to); if (!path) continue;
      const a = buttons.get(edge.from)!.getBoundingClientRect(), b = buttons.get(edge.to)!.getBoundingClientRect();
      const x1 = a.left - base.left + a.width / 2, y1 = a.bottom - base.top + 3, x2 = b.left - base.left + b.width / 2, y2 = b.top - base.top - 4;
      const gutter = Math.max(a.right, b.right) - base.left + 14;
      path.setAttribute('d', Math.abs(x1 - x2) < 1 && Math.abs(y2 - y1) > a.height ? `M ${x1} ${y1} H ${gutter} V ${y2 - 12} H ${x2} V ${y2}` : `M ${x1} ${y1} C ${x1} ${y1 + 15}, ${x2} ${y2 - 15}, ${x2} ${y2}`);
      path.classList.toggle('is-selected', edge.to === current || edge.from === current);
      if (edge.to === current && mode === 'graph') {
        const label = canvas.ownerDocument.createElementNS(svg.namespaceURI, 'text') as SVGTextElement; label.setAttribute('x', String(x2 + 5)); label.setAttribute('y', String(y2 - 9)); label.textContent = edge.reason.length > 24 ? edge.reason.slice(0, 24) + '…' : edge.reason; svg.append(label); labels.push(label);
      }
    }
  };
  const schedule = () => { if (!disposed && frame === undefined) { const request = canvas.ownerDocument.defaultView?.requestAnimationFrame; if (request) frame = request.call(canvas.ownerDocument.defaultView, draw); else draw(); } };
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule); observer?.observe(canvas); buttons.forEach(button => observer?.observe(button)); schedule();
  const reveal = (key: string) => {
    const button = buttons.get(key); if (!button) return;
    const top = button.offsetTop, left = button.offsetLeft;
    if (top < viewport.scrollTop || top + button.offsetHeight > viewport.scrollTop + viewport.clientHeight) viewport.scrollTop = Math.max(0, top - (viewport.clientHeight - button.offsetHeight) / 2);
    if (left < viewport.scrollLeft || left + button.offsetWidth > viewport.scrollLeft + viewport.clientWidth) viewport.scrollLeft = Math.max(0, left - (viewport.clientWidth - button.offsetWidth) / 2);
  };
  return {
    select: key => { current = key; buttons.forEach((button, id) => button.setAttribute('aria-pressed', String(id === key))); reveal(key); schedule(); },
    dispose: () => { disposed = true; observer?.disconnect(); if (frame !== undefined) canvas.ownerDocument.defaultView?.cancelAnimationFrame(frame); },
  };
}
