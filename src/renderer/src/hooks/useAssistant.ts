import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentActivityStatus } from "../../../shared/agent";
import { EventChannel, InvokeChannel } from "../../../shared/ipc";
import type { SearchResult } from "../../../shared/search";

/** One entry in the conversation, in the order it happened. */
export type AssistantItem =
  | { kind: "user"; id: string; text: string }
  | { kind: "reply"; id: string; text: string }
  /** The reply failed or was stopped. `text` is ready to show. */
  | { kind: "error"; id: string; text: string }
  | {
      kind: "activity";
      id: string;
      tool: string;
      input: Record<string, unknown>;
      status: AgentActivityStatus;
      error?: string;
      /** Posts the call found so far, in the order they were found. */
      posts: SearchResult[];
    }
  | {
      kind: "confirm";
      id: string;
      url: string;
      text: string | null;
      /** The person's answer, or null while the question is open. */
      allowed: boolean | null;
    };

export interface AssistantState {
  items: AssistantItem[];
  /** Whether a reply is in progress. */
  working: boolean;
  send: (text: string) => void;
  stop: () => void;
  reset: () => void;
  answer: (requestId: string, allowed: boolean) => void;
}

let nextId = 0;
const localId = () => `local-${nextId++}`;

/**
 * The conversation with the assistant. Main keeps what the model needs; this
 * keeps what the screen shows. Lives in App, so the conversation survives
 * switching to a search and back.
 *
 * @param describeError Turns a failed reply's error into a message to show.
 * @param stoppedMessage What to show when the person stops a reply.
 */
export function useAssistant(
  describeError: (error: unknown) => string,
  stoppedMessage: string,
): AssistantState {
  const [items, setItems] = useState<AssistantItem[]>([]);
  const [working, setWorking] = useState(false);
  // Replies from before a reset still resolve, so drop them.
  const generation = useRef(0);
  const stopped = useRef(false);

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

  // Event: the assistant asks before it likes a post.
  useEffect(
    () =>
      window.api.on(EventChannel.AgentConfirm, ({ requestId, url, text }) =>
        setItems((current) => [
          ...current,
          { kind: "confirm", id: requestId, url, text, allowed: null },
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
        .invoke(InvokeChannel.AgentSend, text)
        .then((reply) => {
          if (run !== generation.current) return;
          setItems((current) => [...current, { kind: "reply", id: localId(), text: reply }]);
        })
        .catch((error) => {
          if (run !== generation.current) return;
          const message = stopped.current ? stoppedMessage : describeError(error);
          setItems((current) => [...current, { kind: "error", id: localId(), text: message }]);
        })
        .finally(() => {
          if (run !== generation.current) return;
          settle(null, false);
          setWorking(false);
        });
    },
    [describeError, stoppedMessage, settle],
  );

  const stop = useCallback(() => {
    stopped.current = true;
    void window.api.invoke(InvokeChannel.AgentStop);
  }, []);

  const reset = useCallback(() => {
    generation.current++;
    void window.api.invoke(InvokeChannel.AgentReset);
    setItems([]);
    setWorking(false);
  }, []);

  const answer = useCallback(
    (requestId: string, allowed: boolean) => {
      settle(requestId, allowed);
      void window.api.invoke(InvokeChannel.AgentAnswer, requestId, allowed);
    },
    [settle],
  );

  return { items, working, send, stop, reset, answer };
}
