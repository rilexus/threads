import type { MouseEvent } from "react";
import styled from "styled-components";
import type { SearchResult } from "../../../shared/search";
import { useI18n } from "../i18n";
import { PostCard, PostList } from "./PostCard";

const Header = styled.p`
  margin: 0;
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
  const { t } = useI18n();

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
      <PostList aria-label={t.results.listLabel(searchName)} aria-busy={crawling}>
        {results.map((result) => (
          <PostCard
            key={result.id}
            post={result}
            onDelete={(event) => deletePost(event, result)}
          />
        ))}
      </PostList>
    </>
  );
}
