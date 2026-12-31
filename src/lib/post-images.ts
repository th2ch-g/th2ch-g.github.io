import { parseFragment, type DefaultTreeAdapterTypes as Html } from 'parse5';

// Keep the first preview discoverable by the browser's preload scanner.
export function deferPostImages(html: string): string {
  if (!html.includes('<img')) return html;
  const edits: { start: number; end: number; replacement: string }[] = [];
  function visit(parent: Html.ParentNode, seen = false): boolean {
    for (const node of parent.childNodes) {
      if (!('tagName' in node)) continue;
      if (node.tagName === 'template' && 'content' in node) {
        visit(node.content);
      } else if (node.tagName !== 'img') {
        if (node.tagName !== 'picture' && node.tagName !== 'noscript') seen = visit(node, seen);
      } else {
        const attrs = new Map(node.attrs.map(({ name, value }) => [name, value]));
        const loc = node.sourceCodeLocation;
        const inCard = 'attrs' in parent && parent.attrs.some(({ name, value }) =>
          name === 'class' && value.split(/\s+/).includes('link-card-thumb'));
        if (attrs.get('loading') !== 'lazy' || !attrs.get('src') || attrs.has('srcset')
          || !loc?.attrs?.src || (!inCard && !(attrs.has('width') && attrs.has('height')))) continue;
        if (!seen) {
          seen = true;
          continue;
        }
        const { startOffset: start, endOffset: end } = loc;
        const src = loc.attrs.src.startOffset;
        const original = html.slice(start, end);
        if (original.toLowerCase().includes('</noscript')) continue;
        edits.push({ start, end, replacement: html.slice(start, src) + 'data-post-' + html.slice(src, end)
          + `<noscript>${original}</noscript>` });
      }
    }
    return seen;
  }
  visit(parseFragment(html, { sourceCodeLocationInfo: true }));
  for (const { start, end, replacement } of edits.sort((a, b) => b.start - a.start)) {
    html = html.slice(0, start) + replacement + html.slice(end);
  }
  return html;
}
