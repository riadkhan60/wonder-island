import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";

interface ClosedBookProps {
  titleId: string;
  /** The book did not come. */
  lost: boolean;
  /** Asks for it once more. */
  onAgain: () => void;
}

/** The cover of the storybook, seen until its pages are there; and when they cannot come, what a child can do about it. */
export function ClosedBook({ titleId, lost, onAgain }: ClosedBookProps) {
  return (
    <div className="story story--closed" data-lost={lost ? "" : undefined}>
      <Icon name="stories" className="story__emblem" />
      <h1 id={titleId} className="story__book">
        Everybody&rsquo;s Storybook
      </h1>
      <p className="story__wait" role="status">
        {lost ? "The book did not come. Is there internet here?" : "Opening the book…"}
      </p>
      <form method="dialog" className="story__choices">
        {lost && (
          <Button tone="leaf" onClick={onAgain}>
            <Icon name="restart" />
            Try again
          </Button>
        )}
        <Button type="submit" tone="cloud">
          <Icon name="close" />
          Close
        </Button>
      </form>
    </div>
  );
}
