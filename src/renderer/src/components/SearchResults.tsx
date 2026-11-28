import type { MouseEvent } from "react";
import styled from "styled-components";
import type { SearchResult } from "../../../shared/search";
import { useI18n } from "../i18n";

const List = styled.ol`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(3)};
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Card = styled.li`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => theme.space(4)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.colors.background};
`;

const Text = styled.p`
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space(2)};
`;

const DeleteButton = styled.button`
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin-left: auto;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: ${({ theme }) => theme.colors.textSecondary};
  cursor: pointer;

  &:hover {
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.text};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: 1px;
  }
`;

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M6.8 7v4M9.2 7v4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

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

const Header = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Published = styled.time`
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Message = styled.p`
  margin: auto;
  max-width: 40ch;
  text-align: center;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

interface SearchResultsProps {
  /** The selected thread's name, or null when no thread is selected. */
  threadName: string | null;
  /** The thread's saved posts, or null while they load. */
  results: SearchResult[] | null;
  /** Whether the thread's crawl is running. */
  crawling: boolean;
  /** How many saved posts the thread's time range hides. */
  hiddenCount: number;
  onDelete: (post: SearchResult) => void;
}

/** Shows the posts found for the selected thread, or what to do to find some. */
export function SearchResults({
  threadName,
  results,
  crawling,
  hiddenCount,
  onDelete,
}: SearchResultsProps) {
  const { t, language } = useI18n();
  const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });

  function deletePost(event: MouseEvent<HTMLButtonElement>, post: SearchResult) {
    // Keyboard users keep their place: focus moves to the next post's delete
    // button, or the previous one at the end of the list.
    const button = event.currentTarget;
    const card = button.closest("li");
    const neighbor = (card?.nextElementSibling ?? card?.previousElementSibling)?.querySelector<HTMLButtonElement>(
      "button[data-delete]",
    );
    const fromKeyboard = button.matches(":focus-visible");
    onDelete(post);
    if (fromKeyboard) requestAnimationFrame(() => neighbor?.focus());
  }

  if (threadName === null) {
    return <Message>{t.results.noThread}</Message>;
  }
  if (!results?.length) {
    if (crawling) {
      return <Message aria-busy="true">{t.results.waiting(threadName)}</Message>;
    }
    if (results === null) {
      return <Message aria-busy="true">{t.results.loading(threadName)}</Message>;
    }
    if (hiddenCount > 0) {
      return <Message>{t.results.noneInRange(threadName)}</Message>;
    }
    return <Message>{t.results.empty(threadName)}</Message>;
  }

  return (
    <>
      {/* Not a live region: the count changes too often to announce. */}
      <Header>
        {crawling ? t.results.crawling(results.length) : t.results.count(results.length)}
      </Header>
      {hiddenCount > 0 && <Header>{t.results.hidden(hiddenCount)}</Header>}
      <List aria-label={t.results.listLabel(threadName)} aria-busy={crawling}>
        {results.map((result) => (
          <Card key={result.id}>
            {result.publishedAt && (
              <Published dateTime={result.publishedAt}>
                {dateFormat.format(new Date(result.publishedAt))}
              </Published>
            )}
            <Text>{result.text || t.results.noText}</Text>
            <Actions>
              {result.url && (
                <Link href={result.url} target="_blank" rel="noreferrer">
                  {t.results.openPost}
                </Link>
              )}
              <DeleteButton
                type="button"
                data-delete
                aria-label={t.results.deletePost}
                title={t.results.deletePost}
                onClick={(event) => deletePost(event, result)}
              >
                <TrashIcon />
              </DeleteButton>
            </Actions>
          </Card>
        ))}
      </List>
    </>
  );
}
