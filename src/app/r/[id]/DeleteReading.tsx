'use client';

import { useRouter } from 'next/navigation';

import { DeleteDraft } from '@/app/_components/writing/DeleteDraft';
import type { OutputLanguage } from '@/lib/config/languages';
import { reportCopy } from '@/lib/config/report-copy';

/** Delete a reading you made, with the same confirm as a draft; then home. */
export function DeleteReading({ id, language }: { id: string; language: OutputLanguage }) {
  const router = useRouter();
  const copy = reportCopy(language).delete;
  return (
    <DeleteDraft
      id={id}
      endpoint={`/api/reports/${id}`}
      label={copy.button}
      labels={copy}
      language={language}
      onDeleted={() => {
        router.replace('/');
        router.refresh();
      }}
    />
  );
}
