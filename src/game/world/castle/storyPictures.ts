/**
 * The pictures of the six stories the tapestry tells (`STORIES` in
 * `storyWords.ts`), five of each, in the same little language as the words'
 * pictures and with the same animals in them. What changes from one picture
 * to the next is always plain to see: that is what is to be put in order.
 */
import { WORD_ART, pictureOf } from "./pictures";
import type { Layer, Written } from "./drawing";

/** Things the stories need that are no picture of their own. */
const PARTS: Written = {
  pond: `
    blob pine 0 52 20 22 78 20 101 48 84 82 18 84
    blob sky 4 52 22 26 76 24 97 48 80 78 20 80
    curve white 2.4 22 44 30 40 38 44
    curve white 2.4 60 38 68 34 76 38
    curve white 2.4 56 66 64 62 72 66`,
  duck: `
    blob white 12 48 28 58 50 54 60 44 60 28 72 19 84 28 84 44 80 60 72 78 52 85 30 82 17 68
    poly orange 82 30 99 35 97 40 82 41
    eye 75 30 3.8
    blob steel 32 62 50 58 64 64 54 75 38 75`,
  duckling: `
    line orange 4 44 80 44 94
    line orange 4 58 80 58 94
    blob yellow 14 56 30 60 44 54 50 42 48 26 62 14 78 22 80 40 74 56 72 74 52 86 30 82 18 72
    poly orange 77 25 95 31 93 37 77 39
    eye 68 28 4.6
    blob gold 30 64 46 60 58 66 48 76 34 75`,
  pot: `
    poly coral 26 38 74 38 65 94 35 94
    box rust 20 28 60 14 4`,
  can: `
    line blue 7 34 62 8 36
    poly blue 2 38 12 28 16 33 6 43
    arc blue 5 66 38 20 180 360
    box blue 32 40 52 42 6
    box sky 32 52 52 6`,
  bowl: `
    oval teal 50 44 42 9
    pie teal 50 44 42 0 180
    oval mint 50 44 36 6.4
    box pine 36 84 28 5 2`,
  "plum-cake": `
    oval steel 50 88 46 6
    box honey 12 50 76 36 6
    box white 12 66 76 6
    box cream 12 42 76 16 8
    disc cream 24 58 6
    disc cream 40 60 6
    disc cream 58 60 6
    disc cream 75 58 6
    disc plum 25 38 8
    disc plum 42 35 8
    disc plum 59 35 8
    disc plum 76 38 8
    disc grape 22.6 35 2.2
    disc grape 39.6 32 2.2
    disc grape 56.6 32 2.2
    disc grape 73.6 35 2.2`,
  slice: `
    oval steel 50 84 46 10
    poly honey 16 50 84 50 84 82 16 82
    poly white 16 63 84 63 84 69 16 69
    poly cream 16 40 84 40 84 53 16 53
    disc plum 50 32 13`,
  kite: `
    poly red 50 4 80 36 50 86 20 36
    poly coral 50 4 80 36 50 36
    poly coral 50 86 20 36 50 36
    line cream 2.4 50 6 50 84
    line cream 2.4 22 36 78 36`,
  bows: `
    curve bark 1.8 50 0 42 18 56 38 44 58 54 78 48 96
    both leaf yellow 48 24 34 18 12
    both leaf yellow 50 50 36 44 12
    both leaf yellow 50 78 36 72 12`,
  "owl-up": `
    both blob bark 40 44 26 20 4 10 2 30 10 48 28 62
    both blob brown 40 46 28 28 12 22 12 38 26 54
    blob brown 28 48 31 30 50 25 69 30 72 48 69 72 50 84 31 72
    both poly brown 31 36 27 15 47 28
    oval tan 50 66 14 15
    both disc cream 40 45 10.6
    disc ink 41 45 5.6
    disc ink 61 45 5.6
    disc white 43 42.6 2
    disc white 63 42.6 2
    poly orange 46 49 54 49 50 57
    both oval orange 43 85 5 4`,
  home: `
    box cream 14 44 72 46
    poly plum 4 48 50 8 96 48
    poly grape 18 46 50 18 82 46
    box brown 42 60 17 30 8
    box blue 21 58 13 13 2
    box blue 67 58 13 13 2
    disc gold 54.6 77 2`,
  "dog-run": `
    taper brown 8 4 22 52 10 42 8 28
    line tan 8 34 66 18 82
    line bark 9 20 80 15 85
    line tan 8 44 68 40 88
    line bark 9 41 84 40 90
    line tan 8 66 66 84 80
    line bark 9 82 78 87 83
    line tan 8 60 68 66 88
    line bark 9 65 84 67 90
    blob tan 20 54 34 46 56 46 70 50 74 60 66 72 40 74 24 68
    oval brown 40 54 10 7
    oval tan 76 38 16 14
    blob brown 68 26 58 28 50 40 54 52 64 48 70 36
    oval cream 87 44 9 6.6
    disc ink 94 40 3.4
    eye 80 35 3.6
    curve ink 1.5 82 48 87 50.6 92 47.4
    curve red 4.6 62 46 66 54 72 54`,
  "dog-nap": `
    taper brown 8 4 14 74 4 66 8 56
    blob tan 8 78 14 58 36 48 62 52 76 64 78 82 40 88 14 86
    oval brown 38 60 13 8
    line tan 9 58 84 80 85
    line cream 9 78 85 84 85
    oval tan 78 66 18 15
    blob brown 68 54 58 58 54 72 60 82 70 76 74 62
    oval cream 88 73 10 7
    disc ink 95.6 69 3.4
    curve ink 1.8 77 63 81 66 85.6 63
    curve ink 1.5 84 78 88 80 92 77.6`,
  drops: `
    both taper blue 1 8 20 30 9 22
    both taper blue 1 8 30 18 23 6
    taper blue 1 8 50 14 50 1
    both taper blue 1 7 12 44 1 40
    both taper blue 1 6 40 13 37 4`,
};

/** Each story's five pictures, in the order they happen. */
const SCENES: Readonly<Record<string, readonly [string, string, string, string, string]>> = {
  hat: [
    // Pig had a big new hat.
    `
    tone ice
    box moss 0 78 100 22
    star gold 12 26 6 4 0.3
    star gold 88 20 6 4 0.3
    star gold 84 48 4.6 4 0.3
    use pig 50 60 0.8
    use hat 50 22 0.7`,
    // The wind blew it into the pond.
    `
    tone ice
    box moss 0 58 100 42
    use pond 68 80 0.62
    curve grey 2.6 4 24 20 17 38 24 48 17 43 9 36 13
    curve grey 2.6 6 38 24 33 38 38
    curve grey 2.6 60 14 72 10 84 15 90 8 84 3
    use pig 19 64 0.52
    use hat 66 42 0.5 28`,
    // A duck sat down in it.
    `
    tone ice
    box moss 0 40 100 60
    use pond 50 70 1.05
    use duck 52 42 0.66
    use hat 50 66 0.74 180
    curve white 3 20 86 34 91 50 87 66 91 80 86`,
    // There were three eggs in the hat.
    `
    tone ice
    box moss 0 46 100 54
    oval white 31 36 12 16 -14
    oval cream 69 36 12 16 14
    oval white 50 30 12.5 17
    use hat 50 62 0.96 180`,
    // Three little ducks said hello to Pig.
    `
    tone ice
    box moss 0 58 100 42
    use hat 79 47 0.4 180
    use pig 23 54 0.6
    flip duckling 52 80 0.34
    flip duckling 69 72 0.34
    flip duckling 86 80 0.34
    line grey 2.4 46 62 41 57
    line grey 2.4 52 58 50 51
    line grey 2.4 59 59 61 52`,
  ],
  seed: [
    // Hen put a seed in a pot.
    `
    tone ice
    box moss 0 82 100 18
    use hen 34 57 0.74
    oval bark 73 43 3.4 5 20
    line grey 1.8 70.6 50 70.4 54.5
    line grey 1.8 75.6 50 75.6 54.5
    use pot 78 76 0.46`,
    // She gave it a drink.
    `
    tone ice
    box moss 0 82 100 18
    use hen 31 57 0.74
    use pot 79 78 0.42
    flip can 64 33 0.48 -10
    line blue 2.6 85 40 84 47
    line blue 2.6 91 41 91 48
    line blue 2.6 80 48 79 55
    line blue 2.6 87 53 87 60`,
    // A green shoot came up.
    `
    tone ice
    box moss 0 82 100 18
    use hen 34 57 0.74
    line green 3.4 78 68 78 57
    leaf green 78 58 67 50 9
    leaf moss 78 58 89 50 9
    use pot 78 76 0.46`,
    // It grew as tall as Hen.
    `
    tone ice
    box moss 0 82 100 18
    use hen 34 57 0.74
    line green 4 78 68 78 40
    leaf green 78 62 63 53 10
    leaf moss 78 54 94 45 10
    leaf green 78 47 65 39 9
    oval yellow 78 32 4 6
    leaf green 75 43 75 27 7
    leaf green 81 43 81 27 7
    use pot 78 76 0.46`,
    // A big yellow flower opened.
    `
    tone ice
    box moss 0 82 100 18
    use hen 34 57 0.74
    line green 4 78 68 78 30
    leaf green 78 65 63 57 10
    leaf moss 78 62 94 54 10
    use flower-head 78 37 0.62
    use pot 78 76 0.46`,
  ],
  cake: [
    // Fox put three eggs in a bowl.
    `
    tone sand
    use fox 29 46 0.82
    box brown 0 82 100 18
    box bark 0 82 100 4
    oval white 56 25 6 8 -16
    oval white 71 16 6 8
    oval white 86 26 6 8 16
    line grey 1.8 71 28 71 36
    line grey 1.8 58 38 59 44
    line grey 1.8 84 39 83 45
    use bowl 71 66 0.56`,
    // He mixed and mixed with a spoon.
    `
    tone sand
    use fox 29 46 0.82
    box brown 0 82 100 18
    box bark 0 82 100 4
    use bowl 71 66 0.56
    oval honey 71 62.6 20 3.4
    curve cream 1.8 56 62.4 66 60.4 78 61.2 82 63 72 64.4 64 63.4
    line tan 4.6 74 62 86 24
    curve rust 2.6 62 38 67 28 76 23
    curve rust 2.6 96 32 97 43 91 51
    curve rust 2.6 56 50 57 43 60 38
    disc honey 52 54 2.6
    disc honey 92 57 2.2
    disc white 26 57 2.4
    disc white 33 51 1.8`,
    // The cake went into the oven.
    `
    tone sand
    box brown 0 86 100 14
    use fox 24 54 0.72
    box slate 44 20 52 68 5
    box grey 44 20 52 13 5
    disc gold 54 26.5 3
    disc gold 64 26.5 3
    disc gold 74 26.5 3
    box ink 50 40 40 34 4
    box orange 53 43 34 28 3
    box honey 58 54 24 13 3
    oval cream 70 54 12 4
    line steel 3 53 80 87 80`,
    // It came out, and he put plums on top.
    `
    tone sand
    use fox 27 46 0.8
    box brown 0 82 100 18
    box bark 0 82 100 4
    use plum-cake 71 63 0.54
    disc plum 71 26 6.4
    leaf green 73 20 82 16 5
    line grey 1.8 71 35 71 41`,
    // They all had a slice.
    `
    tone sand
    use fox 18 46 0.52
    use pig 50 46 0.52
    flip hen 81 46 0.54
    box brown 0 70 100 30
    box bark 0 70 100 4
    use slice 18 82 0.26
    use slice 50 82 0.26
    use slice 82 82 0.26`,
  ],
  kite: [
    // Goat made a red kite.
    `
    tone sand
    box brown 0 84 100 16
    use goat 31 58 0.72
    use bows 74 83 0.3
    use kite 74 42 0.72
    disc tan 60 80 6
    arc bark 1.4 60 80 3.6 0 330
    curve bark 1.4 66 81 70 86 73 78`,
    // The wind took it up and up.
    `
    tone sky
    disc green 20 116 60
    curve white 3 2 18 20 11 38 18 48 11 43 3 36 7
    curve white 3 46 88 62 82 80 88 90 81 85 73 78 77
    use goat 24 70 0.44
    curve white 1.6 41 65 58 56 72 36
    use bows 74.4 53 0.3 -14
    use kite 76 24 0.42 20`,
    // It got stuck in a tree.
    `
    tone sky
    box moss 0 82 100 18
    use tree-alone 66 44 1.04
    use bows 75 59 0.28
    use kite 66 32 0.44 -34
    use goat 20 74 0.42`,
    // Owl flew up and got it down.
    `
    tone sky
    box moss 0 82 100 18
    use tree-alone 80 50 0.92
    use goat 17 76 0.38
    line bark 1.6 41 46 47 52
    use bows 42 87 0.2
    use kite 45 63 0.38 12
    use owl-up 41 27 0.56`,
    // Goat and Owl flew it together.
    `
    tone sky
    disc yellow 13 15 9
    disc green 30 122 64
    use goat 22 72 0.44
    use owl-alone 55 78 0.36
    curve white 1.6 40 67 62 58 76 36
    use bows 78.4 50 0.28 -14
    use kite 80 23 0.4 20`,
  ],
  bath: [
    // Dog dug a hole in the mud.
    `
    tone sky
    box brown 0 60 100 40
    disc brown 16 60 14
    disc brown 28 62 10
    oval bark 58 82 34 13
    use dog 58 52 0.74
    blob brown 20 100 24 82 40 88 58 90 76 88 92 82 96 100
    disc bark 26 30 4
    disc bark 16 40 3
    disc bark 34 20 2.8
    disc bark 88 34 3.4
    disc bark 80 22 2.6`,
    // He ran home with muddy feet.
    `
    tone sky
    box moss 0 74 100 26
    use home 81 46 0.42
    use dog-run 33 58 0.62
    oval bark 6 90 3.4 2.4
    oval bark 16 94 3.4 2.4
    oval bark 26 90 3.4 2.4
    oval bark 36 94 3.4 2.4
    line white 2.4 2 52 11 52
    line white 2.4 0 62 8 62`,
    // He had a warm bath.
    `
    tone mint
    box ice 0 84 100 16
    use dog 50 44 0.74
    curve white 3.4 14 38 10 30 16 23 12 15
    curve white 3.4 88 38 84 30 90 23 86 15
    box white 8 58 84 34 15
    box steel 4 55 92 8 4
    disc white 20 54 8
    disc ice 33 52 6.6
    disc white 44 56 6
    disc white 60 55 7
    disc ice 72 52 7.6
    disc white 84 55 7.6
    disc gold 22 92 3.4
    disc gold 78 92 3.4`,
    // He shook, and we all got wet.
    `
    tone mint
    box moss 0 78 100 22
    use hen 13 66 0.4
    use pig 87 66 0.42
    use dog 50 56 0.7
    use drops 50 48 0.92
    taper blue 1 5 15 42 12 48
    taper blue 1 5 86 42 88 48`,
    // He had a nap in the sun.
    `
    tone sky
    box moss 0 62 100 38
    use sun 80 22 0.42
    use dog-nap 44 58 0.86
    line white 2.6 66 40 74 40 66 49 74 49
    line white 2.2 56 28 62 28 56 35 62 35`,
  ],
  apple: [
    // Goat saw an apple in a tree.
    `
    tone sky
    box moss 0 90 100 10
    curve bark 3 74 22 62 13 50 12
    use tree-alone 78 38 1.24
    use apple 50 21 0.24
    use goat 29 73 0.5`,
    // Fox got up on Goat.
    `
    tone sky
    box moss 0 90 100 10
    curve bark 3 74 22 62 13 50 12
    use tree-alone 78 38 1.24
    use apple 50 21 0.24
    use goat 29 73 0.5
    flip fox 24 53 0.4`,
    // Hen got up on Fox.
    `
    tone sky
    box moss 0 90 100 10
    curve bark 3 74 22 62 13 50 12
    use tree-alone 78 38 1.24
    use apple 50 21 0.24
    use goat 29 73 0.5
    flip fox 24 53 0.4
    use hen 25 24 0.35`,
    // The apple came down.
    `
    tone sky
    box moss 0 90 100 10
    use tree-alone 78 38 1.24
    use goat 29 73 0.5
    flip fox 24 53 0.4
    use hen 25 24 0.35
    line white 2.2 47 24 47 38
    line white 2.2 54 22 54 40
    line white 2.2 61 26 61 38
    use apple 54 52 0.24`,
    // They each had a bit of it.
    `
    tone sky
    box moss 0 64 100 36
    use goat 18 52 0.46
    use fox 53 52 0.48
    flip hen 84 54 0.46
    pie red 19 80 11 0 180
    pie cream 19 80 8 0 180
    leaf bark 16 82 17 86 2
    leaf bark 22 82 21 86 2
    pie red 51 82 11 0 180
    pie cream 51 82 8 0 180
    leaf bark 48 84 49 88 2
    leaf bark 54 84 53 88 2
    pie red 83 80 11 0 180
    pie cream 83 80 8 0 180
    leaf bark 80 82 81 86 2
    leaf bark 86 82 85 86 2`,
  ],
};

const STORY_ART: Written = {
  ...WORD_ART,
  ...PARTS,
  ...Object.fromEntries(Object.entries(SCENES).flatMap(([story, five]) => five.map((art, at) => [`${story}-${at}`, art]))),
};

/** Picture `at` of a story's five, counting from 0. */
export const storyPictureOf = (story: string, at: number): { tone: string; layers: readonly Layer[] } => pictureOf(`${story}-${at}`, STORY_ART);
