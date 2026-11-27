import styled from "styled-components";
import type { SearchResult } from "../../../shared/search";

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

const Message = styled.p`
  margin: auto;
  max-width: 40ch;
  text-align: center;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

interface SearchResultsProps {
  /** The selected thread's name, or null when no thread is selected. */
  threadName: string | null;
  /** The thread's results, or null before its first search. */
  results: SearchResult[] | null;
  loading: boolean;
}

/** Shows the selected thread's search results, or what to do to get some. */
export function SearchResults({ threadName, results, loading }: SearchResultsProps) {
  if (threadName === null) {
    return <Message>Select a thread, then click its play button to search Threads.</Message>;
  }
  if (loading) {
    return <Message aria-busy="true">Loading results for “{threadName}”…</Message>;
  }
  if (results === null) {
    return <Message>Click the play button next to “{threadName}” to search Threads.</Message>;
  }
  if (results.length === 0) {
    return <Message>No results for “{threadName}”.</Message>;
  }

  return (
    <List aria-label={`Results for ${threadName}`}>
      {results.map((result) => (
        <Card key={result.id}>
          <Text>{result.text || "This result has no text."}</Text>
          {result.url && (
            <Link href={result.url} target="_blank" rel="noreferrer">
              Open post
            </Link>
          )}
        </Card>
      ))}
    </List>
  );
}
