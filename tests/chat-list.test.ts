/** Chat-Bereich der App: Liste aller Unterhaltungen mit Ungelesenen, nur für Mitglieder. */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "@/lib/db";
import { listChats } from "@/lib/chat-list";
import { markRead, sendMessage } from "@/lib/chat";
import { day, makeCopy, makeUser, reset } from "./helpers";

beforeEach(reset);
afterAll(() => sql.end());

describe("Chat-Liste", () => {
  it("zeigt Unterhaltungen mit Ungelesenen und nur den Mitgliedern", async () => {
    const marc = await makeUser("Marc");
    const lea = await makeUser("Lea");
    const eva = await makeUser("Eva");
    const copy = await makeCopy(marc, "Homo faber");
    const [l] = await sql<{ id: string }[]>`
      insert into loans (kind, status, copy_id, owner_id, borrower_id, wanted)
      values ('lend', 'accepted', ${copy}, ${marc.id}, ${lea.id}, daterange(${day(1)}::date, ${day(10)}::date)) returning id`;
    // ohne Nachricht: keine Unterhaltung
    expect((await listChats(marc.id)).chats).toHaveLength(0);

    await sendMessage(lea.id, { type: "loan", id: l.id }, { body: "Passt Samstag?" });
    await sendMessage(lea.id, { type: "loan", id: l.id }, { body: "Am Bahnhof?" });
    const m = await listChats(marc.id);
    expect(m.unread).toBe(2);
    expect(m.chats[0]).toMatchObject({ type: "loan", loan_id: l.id, title: "Homo faber", last_body: "Am Bahnhof?", last_from_me: false, unread: 2 });
    expect(m.chats[0].others.map((o) => o.first_name)).toEqual(["Lea"]);
    expect((await listChats(lea.id)).chats[0]).toMatchObject({ unread: 0, last_from_me: true });
    // Fremde sehen nichts
    expect((await listChats(eva.id)).chats).toHaveLength(0);

    await markRead(marc.id, { type: "loan", id: l.id });
    expect((await listChats(marc.id)).unread).toBe(0);

    // Blockiert: Unterhaltung verschwindet aus der eigenen Liste
    await sql`insert into blocks (blocker_id, blocked_id) values (${marc.id}, ${lea.id})`;
    expect((await listChats(marc.id)).chats).toHaveLength(0);
  });
});
