/** Where a link can be sent from a browser without an app of ours: one list, used by every share surface. */
export type Network = {
  name: string;
  /** A channel named in the reader's language (Email → E-Mail) rather than by its brand. */
  translated?: 'email';
  href: (text: string, url: string, title: string) => string;
};

export const NETWORKS: Network[] = [
  { name: 'WhatsApp', href: (text) => 'https://wa.me/?text=' + encodeURIComponent(text) },
  {
    name: 'Telegram',
    href: (text, url) =>
      'https://t.me/share/url?url=' +
      encodeURIComponent(url) +
      '&text=' +
      encodeURIComponent(text.replace(url, '').trim()),
  },
  { name: 'Signal', href: (text) => 'sgnl://send?text=' + encodeURIComponent(text) },
  { name: 'X', href: (text) => 'https://x.com/intent/post?text=' + encodeURIComponent(text) },
  {
    name: 'Bluesky',
    href: (text) => 'https://bsky.app/intent/compose?text=' + encodeURIComponent(text),
  },
  {
    name: 'LinkedIn',
    href: (_text, url) =>
      'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url),
  },
  {
    name: 'Facebook',
    href: (_text, url) => 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url),
  },
  {
    name: 'Email',
    translated: 'email',
    href: (text, _url, title) =>
      'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(text),
  },
];
