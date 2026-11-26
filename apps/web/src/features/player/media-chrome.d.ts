import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// The media-chrome elements the player uses, as JSX sees them; they are web components.
type MediaElement<Attributes = object> = DetailedHTMLProps<
  HTMLAttributes<HTMLElement>,
  HTMLElement
> &
  Attributes & { notooltip?: boolean };

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'media-controller': MediaElement<{ hotkeys?: string; autohide?: string }>;
      'media-control-bar': MediaElement;
      'media-play-button': MediaElement;
      'media-time-display': MediaElement<{ showduration?: boolean }>;
      'media-fullscreen-button': MediaElement;
    }
  }
}
