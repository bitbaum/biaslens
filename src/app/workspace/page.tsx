import { permanentRedirect } from 'next/navigation';

/** The old hub for the longer tools: they are listed on /tools now (6 Dec 2026). */
export default function Workspace() {
  permanentRedirect('/tools');
}
