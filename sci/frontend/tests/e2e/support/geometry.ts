import type { Page } from '@playwright/test';

export type Violation = { rule: string; detail: string; selector: string; box: string };

/** Rules that stay true for any content; the stress and empty-state passes use only these. */
export const ROBUST_RULES = ['page-overflow', 'off-screen', 'text-overflow', 'overlap', 'row-misaligned', 'card-height'];

/**
 * Measures the rendered page (getBoundingClientRect / getComputedStyle) and lists layout defects.
 * `root` limits the check to an open dialog or menu. `touch` adds the finger-size rules.
 */
export async function measure(page: Page, opts: { root?: string; touch?: boolean } = {}): Promise<Violation[]> {
  return page.evaluate(({ root, touch }) => {
    type V = { rule: string; detail: string; selector: string; box: string };
    const out: V[] = [];
    const seen = new Set<string>();
    const vw = document.documentElement.clientWidth;
    const scope: Element = (root && document.querySelector(root)) || document.body;

    const name = (el: Element) => {
      const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3) : [];
      const own = el.tagName.toLowerCase() + cls.map((c) => `.${c}`).join('');
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      const p = el.parentElement;
      const pc = p && typeof p.className === 'string' && p.className ? `.${p.className.trim().split(/\s+/)[0]} > ` : '';
      return `${pc}${own}${label ? ` "${label}"` : ''}`;
    };
    const box = (r: DOMRect) => `x=${Math.round(r.left)} y=${Math.round(r.top)} w=${Math.round(r.width)} h=${Math.round(r.height)}`;
    const add = (rule: string, el: Element, detail: string) => {
      const key = `${rule}|${name(el)}|${detail}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ rule, detail, selector: name(el), box: box(el.getBoundingClientRect()) });
    };
    const style = (el: Element) => getComputedStyle(el);
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && (el as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    const ancestor = (el: Element, test: (s: CSSStyleDeclaration, e: Element) => boolean) => {
      for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) if (test(style(p), p)) return p;
      return null;
    };
    const scrollsX = (el: Element) => !!ancestor(el, (s, p) => p !== document.body && /auto|scroll/.test(s.overflowX));
    // Drawings (icons, charts, the map) are laid out by their own library.
    const inDrawing = (el: Element) => !!el.closest('svg, canvas, .recharts-wrapper, .cp-map, [data-layout-free]');
    const inFlow = (el: Element) => !/absolute|fixed/.test(style(el).position);
    const textRect = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect();
    };
    const hasOwnText = (el: Element) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());

    const all = [...scope.querySelectorAll('*')].filter((el) => !inDrawing(el) && visible(el));

    // 1. Sideways overflow
    if (!root && document.documentElement.scrollWidth > window.innerWidth) {
      add('page-overflow', document.body, `document is ${document.documentElement.scrollWidth}px wide in a ${window.innerWidth}px window`);
    }
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if ((r.right > vw + 1 || r.left < -1) && !scrollsX(el)) add('off-screen', el, `spans ${Math.round(r.left)}..${Math.round(r.right)} in ${vw}px`);
    }

    for (const el of all) {
      const s = style(el);
      const kids = [...el.children].filter((k) => visible(k) && inFlow(k));

      // 2a. Rows that ask for vertical centring must be centred (icons against their text).
      if (/flex/.test(s.display) && /^row/.test(s.flexDirection) && s.alignItems === 'center' && s.flexWrap === 'nowrap') {
        const parts = [...el.childNodes]
          .map((n) => {
            if (n.nodeType === 3 && n.textContent!.trim()) {
              const range = document.createRange();
              range.selectNodeContents(n);
              return { el, r: range.getBoundingClientRect() };
            }
            return n.nodeType === 1 && kids.includes(n as Element) ? { el: n as Element, r: (n as Element).getBoundingClientRect() } : null;
          })
          .filter((p): p is { el: Element; r: DOMRect } => !!p);
        for (let i = 1; i < parts.length; i++) {
          const a = parts[i - 1].r;
          const b = parts[i].r;
          const off = Math.abs(a.top + a.height / 2 - (b.top + b.height / 2));
          if (off > 2) add('row-misaligned', parts[i].el, `centre is ${off.toFixed(1)}px off its neighbour`);
        }
      }

      // 2b. Cards side by side share one height and one gap.
      if (s.display === 'grid' && kids.length > 1 && kids.every((k) => /card|metric/.test(String(k.className)))) {
        const rows = new Map<number, DOMRect[]>();
        for (const k of kids) {
          const r = k.getBoundingClientRect();
          const key = [...rows.keys()].find((t) => Math.abs(t - r.top) < 5) ?? r.top;
          rows.set(key, [...(rows.get(key) || []), r]);
        }
        for (const row of rows.values()) {
          const hs = row.map((r) => r.height);
          if (Math.max(...hs) - Math.min(...hs) > 2) add('card-height', el, `heights ${hs.map(Math.round).join(', ')}`);
          const gaps = row.slice(1).map((r, i) => r.left - row[i].right);
          if (gaps.length > 1 && Math.max(...gaps) - Math.min(...gaps) > 1) add('card-gap', el, `gaps ${gaps.map(Math.round).join(', ')}`);
        }
      }

      // 2c. Stacked form fields share their left edge and width.
      const fields = kids.filter((k) => k.matches('.ui-field'));
      if (fields.length > 1) {
        const rs = fields.map((f) => f.getBoundingClientRect());
        const stacked = rs.every((r, i) => i === 0 || r.top >= rs[i - 1].bottom - 1);
        if (stacked && rs.some((r) => Math.abs(r.left - rs[0].left) > 1 || Math.abs(r.width - rs[0].width) > 1)) {
          add('form-column', el, `left/width ${rs.map((r) => `${Math.round(r.left)}/${Math.round(r.width)}`).join(', ')}`);
        }
      }
      if (/flex|grid/.test(s.display)) {
        // Controls in one row sit on one line even when labels differ.
        const controls = kids
          .map((k) => (k.matches('.ui-btn') ? k : k.querySelector(':scope > .ui-field .ui-input, :scope > .ui-field .ui-select, :scope > .ui-input-wrap .ui-input')))
          .filter((c): c is Element => !!c && visible(c));
        for (let i = 1; i < controls.length; i++) {
          const a = controls[i - 1].getBoundingClientRect();
          const b = controls[i].getBoundingClientRect();
          const sameRow = a.top < b.bottom && b.top < a.bottom;
          if (sameRow && Math.abs(a.bottom - b.bottom) > 2) add('control-baseline', controls[i], `bottom edge ${Math.round(b.bottom)} vs ${Math.round(a.bottom)}`);
        }
      }

      // 3a. Text wider or taller than its box with nothing to show for it.
      if (hasOwnText(el) && !/^(inline|contents)$/.test(s.display) && !/SELECT|OPTION|TEXTAREA|INPUT/.test(el.tagName)) {
        const trimmed = s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none';
        const t = textRect(el);
        const r = el.getBoundingClientRect();
        if (!trimmed && !/auto|scroll/.test(s.overflowX) && (t.right > r.right + 1.5 || t.left < r.left - 1.5)) {
          add('text-overflow', el, `text is ${Math.round(t.width)}px in a ${Math.round(r.width)}px box`);
        }
        const clip = ancestor(el, (p) => p.overflowX === 'hidden' && p.textOverflow !== 'ellipsis');
        if (clip && clip !== document.body && !scrollsX(el) && !trimmed) {
          const c = clip.getBoundingClientRect();
          if (t.right > c.right + 1.5) add('text-overflow', el, `cut ${Math.round(t.right - c.right)}px short by ${name(clip).slice(0, 60)}`);
        }
      }

      // 3b. Neighbours must not cover each other.
      if (/flex|grid|block/.test(s.display) && kids.length > 1 && kids.length < 60) {
        for (let i = 0; i < kids.length; i++) {
          for (let j = i + 1; j < kids.length; j++) {
            if (/sticky|fixed/.test(style(kids[i]).position + style(kids[j]).position)) continue;
            const a = kids[i].getBoundingClientRect();
            const b = kids[j].getBoundingClientRect();
            const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (w > 1.5 && h > 1.5 && style(kids[i]).display !== 'inline' && style(kids[j]).display !== 'inline') {
              add('overlap', kids[j], `covers ${name(kids[i]).slice(0, 60)} by ${Math.round(w)}x${Math.round(h)}px`);
            }
          }
        }
      }
    }

    // 4. Finger-sized targets with room between them
    if (touch) {
      const targets = all
        .filter((el) => el.matches('button, a[href], input:not([type=hidden]), select, textarea, [role=button]'))
        // A link inside a sentence is limited by the line height; that is fine.
        .filter((el) => !(el.tagName === 'A' && style(el).display === 'inline' && el.parentElement && hasOwnText(el.parentElement)))
        .map((el) => {
          const label = el.matches('input[type=checkbox], input[type=radio]') ? el.closest('label') : null;
          return { el, r: (label ?? el).getBoundingClientRect() };
        });
      for (const { el, r } of targets) {
        if (r.width < 39.5 || r.height < 39.5) add('tap-size', el, `${Math.round(r.width)}x${Math.round(r.height)}px, needs 40x40`);
      }
      for (let i = 0; i < targets.length; i++) {
        for (let j = i + 1; j < targets.length; j++) {
          const a = targets[i];
          const b = targets[j];
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
          if (a.el.parentElement !== b.el.parentElement) continue;
          // A button laid over its own field (show password) is part of that field.
          if (!inFlow(a.el) || !inFlow(b.el)) continue;
          const dx = Math.max(a.r.left, b.r.left) - Math.min(a.r.right, b.r.right);
          const dy = Math.max(a.r.top, b.r.top) - Math.min(a.r.bottom, b.r.bottom);
          if (Math.max(dx, dy) < 3.5) add('tap-gap', b.el, `${Math.max(0, Math.round(Math.max(dx, dy)))}px from ${name(a.el).slice(0, 50)}`);
        }
      }
    }
    return out;
  }, opts);
}

/**
 * An open layer (dialog, menu) must be on top at every visible point and fit the window.
 */
export async function layerProblems(page: Page, selector: string): Promise<Violation[]> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return [{ rule: 'layer-missing', detail: 'not open', selector: sel, box: '' }];
    const r = el.getBoundingClientRect();
    const box = `x=${Math.round(r.left)} y=${Math.round(r.top)} w=${Math.round(r.width)} h=${Math.round(r.height)}`;
    const out = [];
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
      out.push({ rule: 'layer-clipped', detail: `does not fit ${innerWidth}x${innerHeight}`, selector: sel, box });
    }
    for (const fx of [0.1, 0.5, 0.9]) {
      for (const fy of [0.1, 0.5, 0.9]) {
        const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (hit && !el.contains(hit)) {
          out.push({ rule: 'layer-covered', detail: `${hit.tagName}.${String(hit.className).slice(0, 40)} is on top`, selector: sel, box });
          return out;
        }
      }
    }
    return out;
  }, selector);
}

/** Replaces every name-like text in tables, cards, headings and menus with a very long one. */
export async function stretchText(page: Page) {
  await page.evaluate(() => {
    const words = 'Venkatanarasimharajuvaripeta Subramaniam Krishnamoorthy Balasubramanian Chidambaram';
    const email = `${'averylongstudentaddress'.repeat(3)}@example.com`;
    const targets = document.querySelectorAll(
      '.shell-content :is(td, .ui-mobile-value, .ui-card-title, .ui-card-desc, .ui-badge, .ui-metric-label, li, p, strong, h3), .shell-footer-user *',
    );
    let i = 0;
    for (const el of targets) {
      if (el.closest('svg, .recharts-wrapper, button, label, [data-layout-free], .ui-week, .ui-capsules')) continue;
      for (const n of el.childNodes) {
        if (n.nodeType === 3 && /[a-z]{3}/i.test(n.textContent!)) n.textContent = i++ % 2 ? email : words;
      }
    }
  });
}
