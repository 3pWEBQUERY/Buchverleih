/**
 * Alle Unterhaltungen einer Person (für den Chat-Bereich der App, wie eine Messenger-Liste):
 * Vorgangs-Chats und Übergabe-Chats (zu dritt bei der direkten Weitergabe), jeweils mit
 * letzter Nachricht, Zahl der ungelesenen und dem Buch. Nur Threads mit mindestens einer Nachricht.
 */
import { sql } from "@/lib/db";

export type ChatListItem = {
  type: "loan" | "handover";
  /** Vorgang bzw. Übergabe-Chat */
  id: string;
  /** Vorgang, zu dem der Chat gehört (bei der Übergabe der eigene) */
  loan_id: string;
  title: string;
  work_id: string;
  cover_key: string | null;
  cover_color: string | null;
  /** Die anderen Mitglieder; Name null bei gelöschtem Konto */
  others: { id: string; first_name: string | null; avatar_key: string | null }[];
  last_body: string | null;
  last_is_proposal: boolean;
  last_from_me: boolean;
  last_is_system: boolean;
  last_at: string;
  unread: number;
  read_only: boolean;
};

type Row = Omit<ChatListItem, "others"> & { others: ChatListItem["others"] | null };

export async function listChats(userId: string): Promise<{ chats: ChatListItem[]; unread: number }> {
  const loanRows = await sql<Row[]>`
    select 'loan' as type, l.id, l.id as loan_id, e.title, e.work_id, e.cover_key, e.cover_color,
           json_build_array(json_build_object(
             'id', o.id, 'first_name', case when o.deleted_at is null then o.first_name end, 'avatar_key', case when o.deleted_at is null then o.avatar_key end)) as others,
           lm.body as last_body, lm.proposal_at is not null as last_is_proposal,
           lm.sender_id = ${userId} as last_from_me, lm.sender_id is null as last_is_system,
           to_json(lm.created_at) #>> '{}' as last_at,
           (select count(*)::int from messages m2
             where m2.loan_id = l.id and m2.sender_id is distinct from ${userId}
               and m2.created_at > coalesce(tr.last_read_at, '-infinity'::timestamptz)) as unread,
           (l.closed_at is not null and l.closed_at < now() - interval '30 days') as read_only
      from loans l
      join copies c on c.id = l.copy_id join editions e on e.id = c.edition_id
      join users o on o.id = case when l.owner_id = ${userId} then l.borrower_id else l.owner_id end
      join lateral (select body, proposal_at, sender_id, created_at from messages m
                     where m.loan_id = l.id order by m.created_at desc, m.id desc limit 1) lm on true
      left join thread_reads tr on tr.user_id = ${userId} and tr.loan_id = l.id
     where (l.owner_id = ${userId} or l.borrower_id = ${userId})
       and not exists (select 1 from blocks b where b.blocker_id = ${userId} and b.blocked_id = o.id)`;
  const chatRows = await sql<Row[]>`
    select 'handover' as type, hc.id, case when p.borrower_id = ${userId} then p.id else n.id end as loan_id,
           e.title, e.work_id, e.cover_key, e.cover_color,
           (select json_agg(json_build_object(
                     'id', u.id, 'first_name', case when u.deleted_at is null then u.first_name end, 'avatar_key', case when u.deleted_at is null then u.avatar_key end))
              from users u where u.id in (n.owner_id, p.borrower_id, n.borrower_id) and u.id <> ${userId}) as others,
           lm.body as last_body, lm.proposal_at is not null as last_is_proposal,
           lm.sender_id = ${userId} as last_from_me, lm.sender_id is null as last_is_system,
           to_json(lm.created_at) #>> '{}' as last_at,
           (select count(*)::int from messages m2
             where m2.handover_chat_id = hc.id and m2.sender_id is distinct from ${userId}
               and m2.created_at > coalesce(tr.last_read_at, '-infinity'::timestamptz)) as unread,
           (hc.read_only_at is not null and hc.read_only_at < now()) as read_only
      from handover_chats hc
      join loans p on p.id = hc.prev_loan_id
      join loans n on n.id = hc.next_loan_id
      join copies c on c.id = n.copy_id join editions e on e.id = c.edition_id
      join lateral (select body, proposal_at, sender_id, created_at from messages m
                     where m.handover_chat_id = hc.id order by m.created_at desc, m.id desc limit 1) lm on true
      left join thread_reads tr on tr.user_id = ${userId} and tr.handover_chat_id = hc.id
     where ${userId} in (n.owner_id, p.borrower_id, n.borrower_id)`;
  const chats = [...loanRows, ...chatRows]
    .map((r) => ({ ...r, others: r.others ?? [] }))
    .sort((a, b) => (a.last_at < b.last_at ? 1 : a.last_at > b.last_at ? -1 : 0))
    .slice(0, 200);
  return { chats, unread: chats.reduce((n, c) => n + (c.read_only ? 0 : c.unread), 0) };
}
