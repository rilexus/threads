import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationItem, ConversationSummary } from "../../../shared/agent";
import { EventChannel, InvokeChannel } from "../../../shared/ipc";

/** One entry in the conversation, in the order it happened. */
export type AssistantItem = ConversationItem;

export interface AssistantState {
  /** The conversation on screen. It's saved once it has a message. */
  conversationId: string;
  items: AssistantItem[];
  /** Saved conversations, most recently changed first. */
  conversations: ConversationSummary[];
  /** Whether a reply is in progress. */
  working: boolean;
  send: (text: string) => void;
  stop: () => void;
  /** Leaves the conversation for a new, empty one. */
  reset: () => void;
  /** Shows a saved conversation. A reply in progress stops. */
  open: (conversationId: string) => void;
  /** Deletes a saved conversation. */
  remove: (conversationId: string) => void;
  answer: (requestId: string, allowed: boolean) => void;
}

let nextId = 0;
const localId = () => `local-${nextId++}`;

/** Puts `summary` first in the list, replacing the older entry for its conversation. */
function upsert(list: ConversationSummary[], summary: ConversationSummary): ConversationSummary[] {
  return [summary, ...list.filter((entry) => entry.id !== summary.id)].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

/**
 * The conversations with the assistant. Main keeps what the model needs and
 * saves every conversation; this keeps what the screen shows. Lives in App, so
 * the conversation survives switching to a search and back.
 *
 * @param describeError Turns a failed request's error into a reason to show.
 */
export function useAssistant(describeError: (error: unknown) => string): AssistantState {
  const [conversationId, setConversationId] = useState<string>(() => crypto.randomUUID());
  const [items, setItems] = useState<AssistantItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [working, setWorking] = useState(false);
  // Replies and conversations requested before the person moved to another
  // conversation still resolve, so drop them.
  const generation = useRef(0);
  const stopped = useRef(false);

  // Request: load the saved conversations once. Ones saved meanwhile are kept.
  useEffect(() => {
    window.api
      .invoke(InvokeChannel.AgentConversationsList)
      .then((saved) => setConversations((current) => saved.reduce(upsert, current)))
      .catch((error) => console.error("Loading the conversations failed:", error));
  }, []);

  // Event: main saved a conversation. Move it to the top of the list.
  useEffect(
    () =>
      window.api.on(EventChannel.AgentConversationSaved, (summary) =>
        setConversations((current) => upsert(current, summary)),
      ),
    [],
  );

  // Event: a tool call started or ended. Updates its row, keeping the posts
  // it found, or adds one.
  useEffect(
    () =>
      window.api.on(EventChannel.AgentActivity, (activity) =>
        setItems((current) => {
          const index = current.findIndex((entry) => entry.kind === "activity" && entry.id === activity.id);
          if (index === -1) return [...current, { kind: "activity", ...activity, posts: [] }];
          return current.map((entry, i) =>
            i === index && entry.kind === "activity" ? { ...entry, ...activity } : entry,
          );
        }),
      ),
    [],
  );

  // Event: a tool call found posts. Show them under its row right away.
  useEffect(
    () =>
      window.api.on(EventChannel.AgentPostsFound, ({ activityId, posts }) =>
        setItems((current) =>
          current.map((entry) => {
            if (entry.kind !== "activity" || entry.id !== activityId) return entry;
            const ids = new Set(entry.posts.map((post) => post.id));
            return { ...entry, posts: [...entry.posts, ...posts.filter((post) => !ids.has(post.id))] };
          }),
        ),
      ),
    [],
  );

  // Event: the assistant asks before it likes or replies to a post.
  useEffect(
    () =>
      window.api.on(EventChannel.AgentConfirm, ({ requestId, action, url, text, reply }) =>
        setItems((current) => [
          ...current,
          { kind: "confirm", id: requestId, action, url, text, reply, allowed: null },
        ]),
      ),
    [],
  );

  /** Records the answer on screen. Open questions are answered no when a reply ends. */
  const settle = useCallback((requestId: string | null, allowed: boolean) => {
    setItems((current) =>
      current.map((item) =>
        item.kind === "confirm" && item.allowed === null && (requestId === null || item.id === requestId)
          ? { ...item, allowed }
          : item,
      ),
    );
  }, []);

  const send = useCallback(
    (text: string) => {
      const run = generation.current;
      stopped.current = false;
      setItems((current) => [...current, { kind: "user", id: localId(), text }]);
      setWorking(true);
      window.api
        .invoke(InvokeChannel.AgentSend, conversationId, text)
        .then((reply) => {
          if (run !== generation.current) return;
          setItems((current) => [...current, { kind: "reply", id: localId(), text: reply }]);
        })
        .catch((error) => {
          if (run !== generation.current) return;
          const reason = stopped.current ? null : describeError(error);
          setItems((current) => [...current, { kind: "error", id: localId(), reason }]);
        })
        .finally(() => {
          if (run !== generation.current) return;
          settle(null, false);
          setWorking(false);
        });
    },
    [conversationId, describeError, settle],
  );

  const stop = useCallback(() => {
    stopped.current = true;
    void window.api.invoke(InvokeChannel.AgentStop);
  }, []);

  /** Shows an empty conversation with a new ID. */
  const startNew = useCallback(() => {
    generation.current++;
    setConversationId(crypto.randomUUID());
    setItems([]);
    setWorking(false);
  }, []);

  const reset = useCallback(() => {
    startNew();
    void window.api.invoke(InvokeChannel.AgentReset);
  }, [startNew]);

  const open = useCallback(
    (id: string) => {
      if (id === conversationId) return;
      const run = ++generation.current;
      setWorking(false);
      window.api
        .invoke(InvokeChannel.AgentConversationOpen, id)
        .then((conversation) => {
          if (run !== generation.current) return;
          if (!conversation) {
            // It's gone, so take it off the list.
            setConversations((current) => current.filter((entry) => entry.id !== id));
            return;
          }
          setConversationId(conversation.id);
          setItems(conversation.items);
        })
        .catch((error) => console.error("Opening the conversation failed:", error));
    },
    [conversationId],
  );

  const remove = useCallback(
    (id: string) => {
      setConversations((current) => current.filter((entry) => entry.id !== id));
      if (id === conversationId) startNew();
      void window.api.invoke(InvokeChannel.AgentConversationDelete, id);
    },
    [conversationId, startNew],
  );

  const answer = useCallback(
    (requestId: string, allowed: boolean) => {
      settle(requestId, allowed);
      void window.api.invoke(InvokeChannel.AgentAnswer, requestId, allowed);
    },
    [settle],
  );

  return { conversationId, items, conversations, working, send, stop, reset, open, remove, answer };
}
