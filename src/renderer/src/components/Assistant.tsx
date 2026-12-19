import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import styled, { keyframes } from "styled-components";
import { MAX_AGENT_MESSAGE_LENGTH, type AgentActivityStatus } from "../../../shared/agent";
import type { Messages } from "../../../shared/i18n";
import type { AssistantItem, AssistantState } from "../hooks/useAssistant";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { PostCard, PostList } from "./PostCard";

const THREADS_ORIGIN = "https://www.threads.com";

const Panel = styled.section`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space(3)};
  padding: ${({ theme }) => `${theme.space(3)} ${theme.space(4)}`};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
`;

const Title = styled.h2`
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.01em;
`;

// Positioned, so the visually hidden labels inside it, which are positioned
// absolutely, stay in its scroll area. Without it they're placed against the
// page, and a long log makes the whole window scroll.
const Log = styled.ol`
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(3)};
  margin: 0;
  padding: ${({ theme }) => theme.space(4)};
  overflow-y: auto;
  list-style: none;
`;

const Intro = styled.p`
  max-width: 52ch;
  margin: auto;
  color: ${({ theme }) => theme.colors.textSecondary};
  text-align: center;
`;

// Messages keep the line breaks people and the model type.
const Bubble = styled.li<{ $mine?: boolean }>`
  align-self: ${({ $mine }) => ($mine ? "flex-end" : "flex-start")};
  max-width: min(72ch, 85%);
  padding: ${({ theme }) => `${theme.space(2)} ${theme.space(3)}`};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme, $mine }) => ($mine ? theme.colors.accent : theme.colors.surface)};
  color: ${({ theme, $mine }) => ($mine ? theme.colors.onAccent : theme.colors.text)};
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const ErrorText = styled.li`
  align-self: flex-start;
  max-width: min(72ch, 85%);
  color: ${({ theme }) => theme.colors.danger};
  font-size: 13px;
  overflow-wrap: anywhere;
`;

// A tool call: its status line, and below it the posts it found.
const ActivityItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
`;

const ActivityLine = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.space(2)};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

// Lined up with the status text, past the 16 px icon and its gap.
const FoundPosts = styled(PostList)`
  max-width: 72ch;
  padding-left: ${({ theme }) => theme.space(6)};
`;

const ActivityText = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
`;

// The reply an auto reply posts, under its row.
const ReplyLine = styled.span`
  color: ${({ theme }) => theme.colors.text};
  white-space: pre-wrap;
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const StatusIcon = styled.span<{ $status: AgentActivityStatus }>`
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 16px;
  height: 20px;
  color: ${({ theme, $status }) => ($status === "failed" ? theme.colors.danger : theme.colors.textSecondary)};

  svg {
    animation: ${({ $status }) => ($status === "running" ? spin : "none")} 900ms linear infinite;
  }
`;

const VisuallyHidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const Card = styled.li`
  align-self: flex-start;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(2)};
  width: min(56ch, 100%);
  padding: ${({ theme }) => theme.space(3)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.background};
`;

const CardTitle = styled.h3`
  margin: 0;
  font-size: 15px;
  font-weight: 600;
`;

const Quote = styled.p`
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

// The reply the assistant wants to post: what the person approves, so it
// stands out from the post it answers.
const ReplyText = styled.blockquote`
  margin: 0;
  padding: ${({ theme }) => `${theme.space(2)} ${theme.space(3)}`};
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.surface};
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const Label = styled.p`
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Secondary = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
  overflow-wrap: anywhere;
`;

const Link = styled.a`
  align-self: flex-start;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.accent};

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 2px;
    border-radius: 2px;
  }
`;

const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.space(2)};
`;

const Composer = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(1)};
  padding: ${({ theme }) => theme.space(4)};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const InputRow = styled.div`
  display: flex;
  align-items: flex-end;
  gap: ${({ theme }) => theme.space(2)};
`;

const Input = styled.textarea`
  flex: 1;
  min-height: 40px;
  max-height: 160px;
  padding: ${({ theme }) => `${theme.space(2)} ${theme.space(3)}`};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
  line-height: 1.4;
  resize: none;
  field-sizing: content;

  &::placeholder {
    color: ${({ theme }) => theme.colors.textSecondary};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: -1px;
  }
`;

const Hint = styled.p`
  margin: 0;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

/** What a tool call does, in the interface language. */
function activityLabel(t: Messages, tool: string, input: Record<string, unknown>): string {
  const query = typeof input.query === "string" ? input.query : "";
  switch (tool) {
    case "threads_search":
      return t.assistant.activity.search(query);
    case "threads_read_posts":
      return t.assistant.activity.read;
    case "threads_scroll":
      return t.assistant.activity.scroll;
    case "threads_collect_posts":
      return t.assistant.activity.collect(query);
    case "threads_find_matching_posts":
      return t.assistant.activity.findMatching(query);
    case "threads_like_post":
      return t.assistant.activity.like;
    case "threads_reply_to_post":
      return t.assistant.activity.reply;
    case "auto_reply":
      return t.assistant.activity.autoReply;
    default:
      return t.assistant.activity.other(tool);
  }
}

/** Whether `url` is safe to link to: an address on Threads. It comes from the model. */
function isThreadsUrl(url: string): boolean {
  return URL.canParse(url) && new URL(url).origin === THREADS_ORIGIN;
}

function StatusGlyph({ status }: { status: AgentActivityStatus }) {
  switch (status) {
    case "running":
      return (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
          <path d="M6 1.5a4.5 4.5 0 0 1 4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "done":
      return (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 6.5l2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "failed":
      return (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "declined":
      return (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 6h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}

interface ConfirmCardProps {
  item: Extract<AssistantItem, { kind: "confirm" }>;
  onAnswer: (allowed: boolean) => void;
}

/** Asks the person to allow a like or a reply, inside the conversation. */
function ConfirmCard({ item, onAnswer }: ConfirmCardProps) {
  const { t } = useI18n();
  const titleId = useId();
  const allowRef = useRef<HTMLButtonElement>(null);
  const open = item.allowed === null;
  const isReply = item.action === "reply";

  // The assistant waits for this answer, so take the person straight to it.
  useEffect(() => {
    if (open) allowRef.current?.focus();
  }, [open]);

  const post = (
    <>
      {item.text ? <Quote>{item.text}</Quote> : <Secondary>{t.assistant.confirmNoText}</Secondary>}
      {isThreadsUrl(item.url) && (
        <Link href={item.url} target="_blank" rel="noreferrer">
          {t.assistant.openPost}
        </Link>
      )}
    </>
  );

  return (
    <Card role="group" aria-labelledby={titleId}>
      <CardTitle id={titleId}>{isReply ? t.assistant.confirmReplyTitle : t.assistant.confirmTitle}</CardTitle>
      {isReply ? (
        <>
          <Label>{t.assistant.yourReply}</Label>
          <ReplyText>{item.reply}</ReplyText>
          <Label>{t.assistant.replyingTo}</Label>
          {post}
        </>
      ) : (
        post
      )}
      {open ? (
        <Actions>
          <Button type="button" onClick={() => onAnswer(false)}>
            {isReply ? t.assistant.dontPost : t.assistant.dontLike}
          </Button>
          <Button ref={allowRef} type="button" $primary onClick={() => onAnswer(true)}>
            {isReply ? t.assistant.postReply : t.assistant.like}
          </Button>
        </Actions>
      ) : (
        <Secondary>
          {isReply
            ? item.allowed
              ? t.assistant.replyAllowed
              : t.assistant.replyDeclined
            : item.allowed
              ? t.assistant.allowed
              : t.assistant.declined}
        </Secondary>
      )}
    </Card>
  );
}

interface AssistantProps {
  assistant: AssistantState;
}

/**
 * A conversation with the assistant, which works on Threads with tools. Tool
 * calls show as rows between the messages, and likes wait for the person's
 * answer in a card.
 */
export function Assistant({ assistant }: AssistantProps) {
  const { t } = useI18n();
  const { conversationId, items, working, send, stop, answer } = assistant;
  const [draft, setDraft] = useState("");
  const id = useId();
  const titleId = `${id}-title`;
  const hintId = `${id}-hint`;
  const logRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const message = draft.trim();
  const canSend = !working && message.length > 0 && message.length <= MAX_AGENT_MESSAGE_LENGTH;

  // Whether the log is scrolled to the end. Posts keep arriving while a tool
  // runs, so the log follows them only from there, not while you read above.
  const atEnd = useRef(true);
  useEffect(() => {
    const log = logRef.current;
    if (log && atEnd.current) log.scrollTop = log.scrollHeight;
  }, [items, working]);

  function onLogScroll() {
    const log = logRef.current;
    if (log) atEnd.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
  }

  function submit() {
    if (!canSend) return;
    // Sending shows the new message and everything after it.
    atEnd.current = true;
    send(message);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Return sends, Shift-Return adds a line. Return while an input method
    // composes text confirms the text instead.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  // A new or another conversation starts with an empty message, ready to type.
  useEffect(() => {
    setDraft("");
    inputRef.current?.focus();
  }, [conversationId]);

  return (
    <Panel aria-labelledby={titleId}>
      <Header>
        <Title id={titleId}>{t.assistant.title}</Title>
      </Header>
      <Log ref={logRef} role="log" aria-label={t.assistant.conversationLabel} onScroll={onLogScroll}>
        {items.length === 0 && <Intro>{t.assistant.intro}</Intro>}
        {items.map((item) => {
          switch (item.kind) {
            case "user":
              return (
                <Bubble key={item.id} $mine>
                  <VisuallyHidden>{t.assistant.you}: </VisuallyHidden>
                  {item.text}
                </Bubble>
              );
            case "reply":
              return (
                <Bubble key={item.id}>
                  <VisuallyHidden>{t.assistant.assistant}: </VisuallyHidden>
                  {item.text}
                </Bubble>
              );
            case "error":
              return (
                <ErrorText key={item.id}>
                  {item.reason === null ? t.assistant.stopped : t.assistant.failed(item.reason)}
                </ErrorText>
              );
            case "activity":
              return (
                <ActivityItem key={item.id}>
                  <ActivityLine>
                    <StatusIcon $status={item.status}>
                      <StatusGlyph status={item.status} />
                    </StatusIcon>
                    <ActivityText>
                      <span>
                        {activityLabel(t, item.tool, item.input)}
                        {item.posts.length > 0 && ` · ${t.results.count(item.posts.length)}`}
                        <VisuallyHidden>: {t.assistant.status[item.status]}</VisuallyHidden>
                      </span>
                      {item.tool === "auto_reply" && typeof item.input.text === "string" && (
                        <ReplyLine>“{item.input.text}”</ReplyLine>
                      )}
                      {item.status === "failed" && item.error && <span>{item.error}</span>}
                    </ActivityText>
                  </ActivityLine>
                  {item.posts.length > 0 && (
                    // Not announced one by one: the log announces the row, and
                    // the count in it says how many posts there are.
                    <FoundPosts aria-label={t.assistant.foundPosts} aria-live="off">
                      {item.posts.map((post) => (
                        <PostCard key={post.id} post={post} />
                      ))}
                    </FoundPosts>
                  )}
                </ActivityItem>
              );
            case "confirm":
              return (
                <ConfirmCard key={item.id} item={item} onAnswer={(allowed) => answer(item.id, allowed)} />
              );
          }
        })}
        {working && (
          <ActivityItem aria-hidden="true">
            <ActivityLine>
              <StatusIcon $status="running">
                <StatusGlyph status="running" />
              </StatusIcon>
              <span>{t.assistant.working}</span>
            </ActivityLine>
          </ActivityItem>
        )}
      </Log>
      <Composer
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <InputRow>
          <Input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            maxLength={MAX_AGENT_MESSAGE_LENGTH}
            placeholder={t.assistant.placeholder}
            aria-label={t.assistant.inputLabel}
            aria-describedby={hintId}
          />
          {working ? (
            <Button type="button" onClick={stop}>
              {t.assistant.stop}
            </Button>
          ) : (
            <Button type="submit" $primary disabled={!canSend}>
              {t.assistant.send}
            </Button>
          )}
        </InputRow>
        <Hint id={hintId}>{t.assistant.inputHint}</Hint>
      </Composer>
    </Panel>
  );
}
