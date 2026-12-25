/** The little pictures of the last chapter: what they show is what happens in it. */
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GUEST_WORLDS, TO_BRING_HOME } from "@/game/chapter/cast";
import { BADGE_ORDER } from "@/game/logic/progression";
import { apart, lightness } from "@/test/colours";
import { AllAboard, CloudFace, FamilyPhoto, FlowerButterfly, FollowMe, ParadeFromAbove, WakingCloud } from "./chapterArt";
import { BadgeSticker, FriendsSticker } from "./Stickers";

const drawn = (art: ReactElement) => renderToStaticMarkup(createElement("svg", null, art));
const count = (html: string, name: string) => html.split(`data-${name}=`).length - 1;
/** Where the parts of a picture stand that carry a name, in the order in which they are drawn. */
const places = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`data-${name}="[^"]*"[^>]*transform="translate\\((-?[\\d.]+) (-?[\\d.]+)\\)`, "g"))].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
const mine = BADGE_ORDER.slice(202);
const sticker = (id: (typeof BADGE_ORDER)[number]) => renderToStaticMarkup(createElement(BadgeSticker, { id }));
const tone = (html: string) => /background-color:(#[0-9a-f]{6})/.exec(html)?.[1] ?? "";

describe("the pictures of the last chapter", () => {
  it("are stuck on light colors, no two of them alike", () => {
    expect(mine).toHaveLength(6);
    const tones = mine.map((id) => tone(sticker(id)));
    for (const color of tones) expect(lightness(color), color).toBeGreaterThan(0.85);
    tones.forEach((a, i) => tones.slice(i + 1).forEach((b) => expect(apart(a, b), `${a} ${b}`).toBeGreaterThan(0.03)));
  });

  it("draw a cloud asleep with its eyes shut, and awake with them open", () => {
    const [asleep, awake] = [false, true].map((open) => drawn(createElement(CloudFace, { x: 24, y: 24, awake: open })));
    expect(count(asleep, "eye")).toBe(0);
    expect(count(asleep, "lid")).toBe(2);
    expect(count(awake, "eye")).toBe(2);
    expect(count(awake, "lid")).toBe(0);
  });

  it("show it waking, with the last of its snores round it", () => {
    const html = drawn(createElement(WakingCloud));
    expect(count(html, "eye")).toBe(2);
    expect(count(html, "snore")).toBeGreaterThanOrEqual(2);
  });

  it("have as many clouds behind Milo's plane as the sticker tells of, two and two in an arrow, somebody on every one", () => {
    const html = drawn(createElement(ParadeFromAbove));
    const clouds = places(html, "cloud");
    expect(clouds).toHaveLength(GUEST_WORLDS.length / 2);
    expect(count(html, "rider")).toBeGreaterThanOrEqual(clouds.length);
    const [plane] = places(html, "plane");
    // Up is towards 0: she is in front of them all, and in the middle.
    for (const { y } of clouds) expect(y).toBeGreaterThan(plane.y + 6);
    for (const { x, y } of clouds) {
      const other = clouds.find((cloud) => Math.abs(cloud.y - y) < 0.01 && Math.abs(cloud.x - plane.x + (x - plane.x)) < 0.01);
      expect(other, `${x} ${y}`).toBeDefined();
    }
    // None of them on top of another.
    clouds.forEach((a, i) => clouds.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(8)));
  });

  it("say how many there are with the number there really is", () => {
    const html = drawn(createElement(AllAboard, { counted: true }));
    const numbers = (picture: string) => [...picture.matchAll(/>(\d+)<\/text>/g)].map((m) => Number(m[1]));
    expect(numbers(html)).toEqual([TO_BRING_HOME]);
    // The sticker for it has no count beside it, and says it itself.
    expect(numbers(sticker("everybodys-hero"))).toEqual([TO_BRING_HOME]);
    expect(count(html, "head")).toBeGreaterThanOrEqual(6);
    expect(count(html, "plane")).toBe(1);
  });

  it("have a smile on the friends' cloud, and no number, where a count of its own stands beside or over them", () => {
    const html = drawn(createElement(AllAboard));
    expect(html).not.toContain("<text");
    expect(count(html, "eye")).toBe(2);
    expect(count(html, "smile")).toBe(1);
    expect(count(html, "head")).toBeGreaterThanOrEqual(6);
    expect(count(html, "plane")).toBe(1);
    // The plane flies in front of the cloud, and not over its face.
    const eyes = [...html.matchAll(/data-eye="" cx="([\d.]+)"/g)].map((m) => Number(m[1]));
    for (const x of eyes) expect(x).toBeLessThan(places(html, "plane")[0].x - 12);
    expect(renderToStaticMarkup(createElement(FriendsSticker))).toContain(html.replace(/^<svg>|<\/svg>$/g, ""));
  });

  it("have Milo in the middle of the family photograph, with somebody to either side and behind him", () => {
    const html = drawn(createElement(FamilyPhoto));
    const [milo] = places(html, "milo");
    expect(milo.x).toBe(24);
    const heads = places(html, "head");
    expect(heads.length).toBeGreaterThanOrEqual(8);
    expect(heads.filter(({ x }) => x < 24).length).toBe(heads.filter(({ x }) => x > 24).length);
    expect(heads.some(({ y }) => y < milo.y - 6)).toBe(true);
  });

  it("have Milo in front with all the others behind him, more of them in every row", () => {
    const html = drawn(createElement(FollowMe));
    const [milo] = places(html, "milo");
    expect(milo.x).toBe(24);
    const heads = places(html, "head");
    // Up is farther away, and whoever is farther away is behind him.
    for (const { y } of heads) expect(y).toBeLessThan(milo.y - 4);
    expect(html.lastIndexOf("data-head=")).toBeLessThan(html.indexOf("data-milo="));
    const rows = [...new Set(heads.map(({ y }) => Math.round(y / 5)))].sort((a, b) => b - a).map((row) => heads.filter(({ y }) => Math.round(y / 5) === row).length);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    rows.slice(1).forEach((many, i) => expect(many).toBeGreaterThan(rows[i]));
    expect(heads.filter(({ x }) => x < 23.9).length).toBe(heads.filter(({ x }) => x > 24.1).length);
  });

  it("have a butterfly out of nothing but flowers, one wing like the other", () => {
    const html = drawn(createElement(FlowerButterfly));
    const flowers = [...html.matchAll(/<circle data-flower="" cx="([\d.]+)" cy="([\d.]+)" r="[\d.]+" fill="(#[0-9a-f]{6})"/g)].map(([, x, y, color]) => ({ x: Number(x), y: Number(y), color }));
    expect(flowers.length).toBeGreaterThan(40);
    expect(new Set(flowers.map(({ color }) => color)).size).toBeGreaterThanOrEqual(3);
    for (const { x, y, color } of flowers) expect(flowers.some((one) => Math.abs(one.x - (48 - x)) < 0.02 && one.y === y && one.color === color), `${x} ${y}`).toBe(true);
    // Every one stands for itself.
    flowers.forEach((a, i) => flowers.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2.4)));
  });
});
