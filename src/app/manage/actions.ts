'use server';

/**
 * The back office's form actions. Each reads who is asking again: an action
 * is an address anybody can post to, whatever page showed the form.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { accessForms, FIELDS } from '@bitbaum/adminkit';

import { db } from '@/lib/db/client';
import { access, caller, signedIn } from '@/lib/manage/access';
import { decideSuggestion } from '@/lib/manage/data';

const PEOPLE = '/manage/people';

export async function invite(form: FormData) {
  const token = await accessForms(access, await caller()).invite(form);
  // Shown once, on the next screen; only its hash is stored.
  if (token) redirect(`${PEOPLE}?invite=${encodeURIComponent(token)}`);
}

export async function revoke(form: FormData) {
  await accessForms(access, await caller()).revoke(form);
  revalidatePath(PEOPLE);
}

export async function remove(form: FormData) {
  await accessForms(access, await caller()).remove(form);
  revalidatePath(PEOPLE);
}

/** Decline a suggested profile (`done` is 1), or open it again. */
export async function decide(form: FormData) {
  if (!(await caller())) return;
  await decideSuggestion(db, String(form.get(FIELDS.id) ?? ''), form.get(FIELDS.done) === '1');
  revalidatePath('/manage/inbox');
}

/** Accept an invitation for the account that is signed in now. */
export async function accept(token: string) {
  const here = `/manage/join?t=${encodeURIComponent(token)}`;
  const me = await signedIn();
  if (!me) redirect(`/sign-in?next=${encodeURIComponent(here)}`);
  redirect((await access.accept(token, me.id)) ? '/manage?welcome=1' : here);
}
