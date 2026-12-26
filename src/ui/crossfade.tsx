import { Component, createRef, type ReactNode, type RefObject } from 'react';
import { calm, topsIn } from './motion';

interface Props {
  /** The element whose content fades. It must be a direct child. */
  box: RefObject<HTMLDivElement | null>;
  /** When this changes, the old content dissolves into the new. */
  look: string;
  /** Changes to this look follow the pointer, so they need no fade. */
  quietLook: string;
  /** Where each [data-glide] element was just before the change. */
  onBefore: (tops: Map<Element, number>) => void;
  children: ReactNode;
}
interface Before { tops: Map<Element, number>; ghost: HTMLElement | null }

/** A class, because only getSnapshotBeforeUpdate can see the page right before React changes it. */
export class Crossfade extends Component<Props> {
  private ghosts = createRef<HTMLDivElement>();

  getSnapshotBeforeUpdate(prev: Props): Before | null {
    const box = this.props.box.current;
    if (!box) return null;
    const { look, quietLook } = this.props;
    return { tops: topsIn(box), ghost: prev.look !== look && look !== quietLook && !calm() ? copyOf(box) : null };
  }

  componentDidUpdate(_props: Props, _state: unknown, before: Before | null) {
    if (!before) return;
    const { ghost, tops } = before;
    this.props.onBefore(ghost ? new Map() : tops);
    if (!ghost) return;
    this.ghosts.current!.replaceChildren(ghost);
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
    this.props.box.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
  }

  render() {
    return (
      <>
        {this.props.children}
        <div ref={this.ghosts} aria-hidden inert className="pointer-events-none absolute top-0 left-0" />
      </>
    );
  }
}

function copyOf(box: HTMLElement) {
  const copy = box.cloneNode(true) as HTMLElement;
  for (const el of copy.querySelectorAll('[id], [for], [name]')) for (const name of ['id', 'for', 'name']) el.removeAttribute(name);
  // A clone keeps attributes but not what was typed.
  const typed = box.querySelectorAll<HTMLInputElement>('input, select');
  copy.querySelectorAll<HTMLInputElement>('input, select').forEach((el, i) => (el.value = typed[i].value));
  return copy;
}
