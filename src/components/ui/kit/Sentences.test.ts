import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Sentences, sentencesOf } from "./Sentences";

describe("what is said, sentence by sentence", () => {
  it.each([
    ["You did it! Yellow goes with yellow!", ["You did it!", "Yellow goes with yellow!"]],
    ["Wonderful!", ["Wonderful!"]],
    ["Hmm... That one is red. Try another one!", ["Hmm...", "That one is red.", "Try another one!"]],
    ["He said “Go!” Then they went.", ["He said “Go!”", "Then they went."]],
    ["Now 2, to the north-east", ["Now 2, to the north-east"]],
    ["It is 3.5 meters long.", ["It is 3.5 meters long."]],
    ["", []],
  ])("%j", (line, sentences) => expect(sentencesOf(line)).toEqual(sentences));

  it("stays the same words for whoever hears them read", () => {
    const line = "You did it! Yellow goes with yellow!";
    const html = renderToStaticMarkup(createElement("p", null, createElement(Sentences, { line })));
    expect(html.replace(/<[^>]*>/g, "")).toBe(line);
    // Each in a piece of its own, so that a line breaks between two sentences before it breaks within one.
    expect(html.match(/class="sentence"/g)).toHaveLength(2);
    expect(renderToStaticMarkup(createElement("p", null, createElement(Sentences, { line: "Wonderful!" })))).toBe("<p>Wonderful!</p>");
  });

  it("breaks only between two sentences where that fills no more than two lines of a phone, and anywhere else where it would take three", () => {
    const pieces = (line: string) => renderToStaticMarkup(createElement("p", null, createElement(Sentences, { line })));
    // Thirty letters fit on a line.
    expect(pieces("Yes! A big fish for the big bucket!").match(/class="sentence"/g)).toHaveLength(2);
    expect(pieces("Yes! Five is more than one. More shells!").match(/class="sentence"/g)).toHaveLength(3);
    for (const line of ["Yes! Orange, purple, orange, purple, orange, purple!", "Hooray! One take away one is zero. None left!"]) expect(pieces(line)).toBe(`<p>${line}</p>`);
  });
});
