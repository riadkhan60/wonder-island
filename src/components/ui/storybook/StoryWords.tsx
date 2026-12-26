import { familyOf } from "@/game/storybook/family";
import { NUMBER_OF_PAGES, pageOf, type Page } from "@/game/storybook/pages";
import { storyPiece } from "@/game/storybook/spoken";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";
import { Ribbon } from "./Ribbon";
import { StoryFace } from "./StoryFace";
import { typeset } from "./typeset";

interface StoryWordsProps {
  page: Page;
  /** What is being read aloud. */
  piece: string | null;
  /** The story has been read. */
  read: boolean;
  /** How many times hello has been said: what it says then hops along. */
  hellos: number;
  /** Goes to somebody else's page. */
  onVisit: (who: string) => void;
}

/** Everything that is written on a page: the profile, and the story with what belongs to it. In a wide book they stand on two pages. */
export function StoryWords({ page, piece, read, hellos, onVisit }: StoryWordsProps) {
  /** Something that can be read aloud, marked while it is. */
  const spoken = (id: string) => ({ "data-piece": id, "data-now": piece === id ? "" : undefined });
  const faces = (who: readonly string[]) => (
    <ul className="story__faces">
      {who.map((one) => (
        <li key={one}>
          <Button bare className="story__who" onClick={() => onVisit(one)}>
            <StoryFace who={one} />
            <span className="story__called">{pageOf(one).name}</span>
          </Button>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <section className="story__profile">
        <h2 className="story__name" tabIndex={-1}>
          <span {...spoken("name")}>
            {page.name} <small>the {page.kind}</small>
          </span>
        </h2>
        <p className="story__from">{page.known === null ? `from ${page.island}` : `${page.known}, from ${page.island}`}</p>
        <p key={hellos} className="story__says" data-said={hellos > 0 ? "" : undefined}>
          <span {...spoken("says")}>{typeset(`"${page.says}"`)}</span>
        </p>
        <dl className="story__likes">
          <div>
            <dt>
              <Icon name="heart" />
              Loves
            </dt>
            <dd>
              <span {...spoken("loves")}>{typeset(page.loves)}</span>
            </dd>
          </div>
          <div>
            <dt>
              <Icon name="star" />
              Good at
            </dt>
            <dd>
              <span {...spoken("goodAt")}>{typeset(page.goodAt)}</span>
            </dd>
          </div>
        </dl>
      </section>

      <section className="story__tale" aria-labelledby="story-title">
        {read && <Ribbon />}
        <h3 id="story-title" className="story__title">
          <span {...spoken("title")}>{typeset(page.title)}</span>
        </h3>
        {page.story.map((lines, paragraph) => (
          <p key={paragraph} className="story__lines">
            {lines.map((line, sentence) => (
              <span key={sentence} className="story__line">
                <span {...spoken(storyPiece(paragraph, sentence))}>{typeset(line)}</span>{" "}
              </span>
            ))}
          </p>
        ))}
        <div className="story__fact">
          <h3>Did you know?</h3>
          <p>
            <span {...spoken("fact")}>{typeset(page.fact)}</span>
          </p>
        </div>
        <div className="story__circle">
          <div>
            <h3>
              <span {...spoken("friend")}>Best friend</span>
            </h3>
            {faces([page.friend])}
          </div>
          {familyOf(page.who).map(({ label, who }) => (
            <div key={label + who[0]}>
              <h3>{label}</h3>
              {faces(who)}
            </div>
          ))}
        </div>
        <p className="story__number">
          Page {page.number} of {NUMBER_OF_PAGES}
        </p>
      </section>
    </>
  );
}
