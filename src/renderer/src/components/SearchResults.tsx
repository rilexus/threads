import type { MouseEvent } from "react";
import styled from "styled-components";
import type { SearchResult } from "../../../shared/search";
import { useI18n } from "../i18n";

const List = styled.ol`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

// Mirrors a Threads post: an avatar column beside the author, text, and actions.
const Card = styled.li`
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  column-gap: ${({ theme }) => theme.space(3)};
  padding: ${({ theme }) => theme.space(3)} 0;

  & + & {
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
`;

const Avatar = styled.span`
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin-top: 2px;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.textSecondary};
  font-size: 15px;
  font-weight: 600;
  text-transform: uppercase;
`;

const Body = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const Byline = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${({ theme }) => theme.space(2)};
  min-width: 0;
`;

const Author = styled.span`
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Text = styled.p`
  margin: 2px 0 0;
  font-size: 15px;
  line-height: 1.4;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(1)};
  /* Pull the first icon's padding out so its glyph lines up with the text. */
  margin: ${({ theme }) => theme.space(1.5)}
    0 -${({ theme }) => theme.space(1.5)} -8px;
`;

const iconButton = `
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
`;

const IconLink = styled.a`
  ${iconButton}
  color: ${({ theme }) => theme.colors.text};

  &:hover {
    background: ${({ theme }) => theme.colors.surface};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: -2px;
  }
`;

// A count beside its icon, as Threads shows likes and replies. It's read-only,
// so it has no hover or pointer, unlike the buttons beside it.
const Stat = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(1)};
  height: 36px;
  min-width: 36px;
  padding: 0 ${({ theme }) => theme.space(2)};
  box-sizing: border-box;
  justify-content: center;
  color: ${({ theme }) => theme.colors.textSecondary};
  font-size: 13px;
  font-variant-numeric: tabular-nums;
`;

const DeleteButton = styled.button`
  ${iconButton}
  color: ${({ theme }) => theme.colors.text};

  &:hover {
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.danger};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.accent};
    outline-offset: -2px;
  }
`;

function Icon({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A paper plane, like the share icon on a Threads post. */
const OPEN_ICON = "M17.5 2.5 8.6 11.4M17.5 2.5l-5.6 15-3.3-6.1-6.1-3.3 15-5.6Z";
const HEART_ICON =
  "M10 16.5S3 12.3 3 7.6A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 7 1.6c0 4.7-7 8.9-7 8.9Z";
/** A speech bubble, like the reply icon on a Threads post. */
const REPLY_ICON =
  "M16.8 13.2A7.5 7.5 0 1 0 13.6 16.6L17.5 17.5 16.8 13.2Z";
const TRASH_ICON =
  "M3.5 5.5h13M8 5.5V3.5h4v2M5.5 5.5l.8 11h7.4l.8-11M8.5 9v4.5M11.5 9v4.5";

/** The author's username from a post link such as `/@name/post/…`, or null. */
function authorOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).pathname.match(/^\/@([^/]+)/)?.[1] ?? null;
  } catch {
    return null;
  }
}

/**
 * How long ago `date` was, as compactly as Threads shows it: "5 min. ago",
 * "3 hr. ago", or the date itself once it's more than a week old.
 */
function formatAge(date: Date, language: string, now = Date.now()): string {
  const seconds = Math.round((date.getTime() - now) / 1000);
  const relative = new Intl.RelativeTimeFormat(language, {
    style: "narrow",
    numeric: "auto",
  });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["second", 60],
    ["minute", 60],
    ["hour", 24],
    ["day", 7],
  ];
  let value = seconds;
  for (const [unit, size] of units) {
    if (Math.abs(value) < size) return relative.format(value, unit);
    value = Math.trunc(value / size);
  }
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(
    date,
  );
}

const Header = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Published = styled.time`
  flex: none;
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const Message = styled.p`
  margin: auto;
  max-width: 40ch;
  text-align: center;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

interface SearchResultsProps {
  /** The selected search's name, or null when no search is selected. */
  searchName: string | null;
  /** The search's saved posts, or null while they load. */
  results: SearchResult[] | null;
  /** Whether the search's crawl is running. */
  crawling: boolean;
  /** How many saved posts the search's time range hides. */
  hiddenCount: number;
  onDelete: (post: SearchResult) => void;
}

/** Shows the posts found for the selected search, or what to do to find some. */
export function SearchResults({
  searchName,
  results,
  crawling,
  hiddenCount,
  onDelete,
}: SearchResultsProps) {
  const { t, language } = useI18n();
  const dateFormat = new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  // Short counts, such as "1.2K", as Threads shows them.
  const countFormat = new Intl.NumberFormat(language, {
    notation: "compact",
    maximumFractionDigits: 1,
  });

  /** A count with its icon, or nothing when the page didn't give the count. */
  function stat(count: number | null, icon: string, label: (count: number) => string) {
    if (count === null) return null;
    const name = label(count);
    return (
      <Stat role="img" aria-label={name} title={name}>
        <Icon d={icon} />
        {count > 0 && <span aria-hidden="true">{countFormat.format(count)}</span>}
      </Stat>
    );
  }

  function deletePost(
    event: MouseEvent<HTMLButtonElement>,
    post: SearchResult,
  ) {
    // Keyboard users keep their place: focus moves to the next post's delete
    // button, or the previous one at the end of the list.
    const button = event.currentTarget;
    const card = button.closest("li");
    const neighbor = (
      card?.nextElementSibling ?? card?.previousElementSibling
    )?.querySelector<HTMLButtonElement>("button[data-delete]");
    const fromKeyboard = button.matches(":focus-visible");
    onDelete(post);
    if (fromKeyboard) requestAnimationFrame(() => neighbor?.focus());
  }

  if (searchName === null) {
    return <Message>{t.results.noSearch}</Message>;
  }
  if (!results?.length) {
    if (crawling) {
      return (
        <Message aria-busy="true">{t.results.waiting(searchName)}</Message>
      );
    }
    if (results === null) {
      return (
        <Message aria-busy="true">{t.results.loading(searchName)}</Message>
      );
    }
    if (hiddenCount > 0) {
      return <Message>{t.results.noneInRange(searchName)}</Message>;
    }
    return <Message>{t.results.empty(searchName)}</Message>;
  }

  return (
    <>
      {/* Not a live region: the count changes too often to announce. */}
      <Header>
        {crawling
          ? t.results.crawling(results.length)
          : t.results.count(results.length)}
      </Header>
      {hiddenCount > 0 && <Header>{t.results.hidden(hiddenCount)}</Header>}
      <List aria-label={t.results.listLabel(searchName)} aria-busy={crawling}>
        {results.map((result) => {
          const author = authorOf(result.url);
          return (
            <Card key={result.id}>
              <Avatar aria-hidden="true">{author?.[0] ?? "?"}</Avatar>
              <Body>
                <Byline>
                  {author && <Author>{author}</Author>}
                  {result.publishedAt && (
                    <Published
                      dateTime={result.publishedAt}
                      title={dateFormat.format(new Date(result.publishedAt))}
                    >
                      {formatAge(new Date(result.publishedAt), language)}
                    </Published>
                  )}
                </Byline>
                <Text>{result.text || t.results.noText}</Text>
                <Actions>
                  {stat(result.likeCount, HEART_ICON, t.results.likes)}
                  {stat(result.replyCount, REPLY_ICON, t.results.replies)}
                  {result.url && (
                    <IconLink
                      href={result.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={t.results.openPost}
                      title={t.results.openPost}
                    >
                      <Icon d={OPEN_ICON} />
                    </IconLink>
                  )}
                  <DeleteButton
                    type="button"
                    data-delete
                    aria-label={t.results.deletePost}
                    title={t.results.deletePost}
                    onClick={(event) => deletePost(event, result)}
                  >
                    <Icon d={TRASH_ICON} />
                  </DeleteButton>
                </Actions>
              </Body>
            </Card>
          );
        })}
      </List>
    </>
  );
}
