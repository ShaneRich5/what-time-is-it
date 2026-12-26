/** Matches --glide in index.css, so scripted and styled movement stay in step. */
export const GLIDE = { duration: 500, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where each [data-glide] element sits inside a widget. */
export function topsIn(box: HTMLElement) {
  const top = box.getBoundingClientRect().top;
  return new Map([...box.querySelectorAll('[data-glide]')].map((el) => [el as Element, el.getBoundingClientRect().top - top]));
}
