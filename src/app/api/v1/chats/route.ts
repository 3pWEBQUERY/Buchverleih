import { route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { listChats } from "@/lib/chat-list";

/** GET /api/v1/chats – alle Unterhaltungen mit letzter Nachricht und ungelesenen (Chat-Bereich der App) */
export const GET = route(async () => {
  const u = await requireUser();
  return listChats(u.id);
});
