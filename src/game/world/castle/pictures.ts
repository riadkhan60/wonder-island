/**
 * A picture for every word a child reads at Storybook Castle, written in the
 * little language of `drawing.ts`. Each is one plain thing on a soft ground,
 * so that it can be told on a button no bigger than a thumb.
 */
import { layersOf, toneOf, withinCard, inkOf, type Layer, type Written } from "./drawing";

/** How round the corners of a picture's card are. */
export const CARD_CORNER = 12;

export const WORD_ART: Written = {
  // -------------------------------------------------------------------------
  // Animals
  // -------------------------------------------------------------------------
  cat: `
    tone mint
    taper orange 9 6 66 84 83 82 88 68 82 56
    blob orange 28 93 31 68 42 56 58 56 69 68 72 93
    oval cream 50 82 11 12
    both poly orange 29 42 27 13 48 26
    both poly pink 32.5 32 31.5 20 42 27
    oval orange 50 42 23.5 19.5
    both line rust 2.6 28 42 34 43
    both line rust 2.6 29 48.5 35 48
    line rust 2.8 50 24.5 50 31
    both line rust 2.6 43 25.5 45 31
    eyes 50 40.5 9.5 3.7
    both oval cream 45.6 50 6 5
    poly rose 46 45.5 54 45.5 50 50
    both curve ink 1.4 50 50 47 54 42.5 52.5
    both line ink 0.9 37 51 23 49
    both line ink 0.9 37 53.5 24 56
    both oval cream 41 92 8.5 4.6`,
  bat: `
    tone night
    star cream 16 14 4
    star cream 86 80 4
    both poly plum 47 40 32 24 6 26 2 52 13 48 20 60 31 55 38 67 48 60
    both line grape 1.6 45 44 30 28 20 58
    both line grape 1.6 45 44 30 28 6 28
    both poly grape 39 42 35 20 50 33
    both poly pink 41 37 38.5 26 47 34
    oval grape 50 52 15 19
    oval lilac 50 60 8.5 9
    eyes 50 46 6 3.4
    smile 50 53.5 9
    both oval grape 45 72 3 2.6`,
  hen: `
    tone honey
    line orange 2.8 44 76 44 92
    line orange 2.8 56 76 56 92
    line orange 2.4 38 92.5 50 92.5
    line orange 2.4 50 92.5 62 92.5
    leaf tan 34 58 8 30 13
    leaf sand 34 62 5 42 13
    leaf cream 34 66 8 54 12
    disc red 59 17.5 5
    disc red 66 14 5
    disc red 72.5 18 4.6
    blob cream 26 52 40 48 52 42 58 24 68 18 77 26 77 42 78 58 62 80 38 80 24 68
    poly orange 75.5 26 89 31.5 75.5 36
    oval red 75 41 3.4 5.4
    eye 68.5 28 3.3
    blob sand 32 55 48 52 60 58 54 69 38 70 29 64
    curve tan 1.6 38 60 46 65 56 61
    curve tan 1.6 34 64 42 69 50 67`,
  pig: `
    tone mint
    curve rose 3.4 74 66 81 61 78 55 73 59 79 66 87 60
    both box rose 32 78 12 15 4
    oval pink 50 66 28 22
    both poly rose 28 32 24 11 46 23
    oval pink 50 42 26 22.5
    eyes 50 38 12 3.7
    oval rose 50 48.5 11 8
    both oval plum 45.8 48.5 2 3
    smile 50 58 11
    both disc rose 30 47 3.8`,
  fox: `
    tone mint
    blob orange 62 90 80 88 91 70 86 48 77 54 73 70
    blob white 86 48 91.5 62 85 64 79 58 78 53
    blob orange 30 93 33 68 42 56 58 56 67 68 70 93
    oval white 50 80 10.5 14
    both poly orange 26 44 24 10 49 28
    both poly bark 25.4 24 24 10 35.5 18.5
    blob orange 25 36 50 25 75 36 67 53 50 64 33 53
    both blob white 25.5 40 39 46 50 63 39 58 30 49
    eyes 50 42 10 3.5
    disc ink 50 61 4
    both box bark 38 88 9.5 6 3`,
  dog: `
    tone ice
    taper brown 9 5 66 84 80 80 87 64
    blob tan 28 93 31 68 42 56 58 56 69 68 72 93
    oval cream 50 82 11 12
    oval tan 50 38 23 21.5
    oval brown 60.5 35 10 12
    both blob brown 34 19 25 21 17 42 21 57 31 53 36 36
    eyes 50 36 10 3.7
    oval cream 50 48 13.5 10
    oval ink 50 43 5.8 4.2
    both curve ink 1.5 50 47 46 54 40 51.5
    blob coral 46.6 53.5 53.4 53.5 54 60 50 63 46 60
    curve red 5 34 60 50 66 66 60
    disc gold 50 67.5 4
    both oval cream 40 92 9 4.6`,
  frog: `
    tone ice
    both oval green 23 78 15 10 -20
    oval green 50 66 29 22
    oval lime 50 72 18 14
    both disc green 33 29 11.5
    oval green 50 45 28 17
    both disc white 33 29 7.6
    disc ink 34 29.5 4.6
    disc ink 66 29.5 4.6
    disc white 35.6 27.6 1.6
    disc white 67.6 27.6 1.6
    curve ink 2.2 30 47 50 56 70 47
    both disc moss 28 51 3.6
    both oval pine 31 90 11 4`,
  goat: `
    tone lime
    box cream 27 62 7 30 2
    box cream 38 64 7 28 2
    box cream 54 64 7 28 2
    box cream 64 62 7 30 2
    both box bark 27 87 7 5.5 1
    box bark 38 87 7 5.5 1
    box bark 54 87 7 5.5 1
    leaf cream 24 50 10 38 9
    blob white 20 52 34 44 58 44 72 50 73 64 60 74 36 74 22 68
    taper white 18 15 64 56 76 34
    taper brown 6 1.5 74 26 67 14 55 10
    taper tan 6 1.5 79 25 76 12 66 5
    leaf sand 73 33 58 36 9
    oval white 80 34 13 9.5 20
    oval pink 90 39 4.4 4
    leaf steel 82 42 78 58 9
    eye 80 31 3.2
    curve ink 1.4 84 42.5 87 44 90.5 43`,
  sheep: `
    tone sky
    both box bark 33 76 7 17 2
    both box brown 41 78 7 15 2
    disc white 50 56 23
    both disc white 30 50 13
    both disc white 33 68 13
    both disc white 40 38 13
    disc white 50 78 11
    both leaf tan 38 46 22 42 10
    oval sand 50 52 13.5 16
    disc white 50 36 9
    both disc white 41.5 38 7
    eyes 50 50 6.5 3.2
    oval rose 50 60 4 2.6
    smile 50 62.5 7`,
  rat: `
    tone honey
    curve rose 3.6 27 78 13 76 8 62 18 52 28 56
    blob grey 21 80 23 60 42 47 62 50 80 62 91 73 84 82 50 84
    disc grey 60 48 10
    disc pink 60 48 6
    disc slate 72 51 9
    disc pink 72.6 51 5.4
    eye 78 64 3.4
    disc rose 91.5 73 3
    line ink 0.9 84 76 96 78
    line ink 0.9 84 74 97 70
    oval pink 37 84 8 3.2
    oval pink 67 84 8 3.2`,
  bug: `
    tone lime
    both line ink 2.8 36 44 19 36
    both line ink 2.8 32 58 12 58
    both line ink 2.8 36 72 19 82
    both curve ink 2.2 45 22 39 11 30 8
    disc ink 50 27 14
    oval red 50 58 28 30
    line ink 2.4 50 31 50 88
    both disc ink 37 46 5
    both disc ink 35 64 5.4
    both disc ink 43.5 78 3.8
    both disc white 44 22 4.4
    disc ink 44.8 22.4 2.2
    disc ink 56.8 22.4 2.2`,
  snail: `
    tone lime
    blob sand 7 86 28 79 58 80 76 66 80 48 90 46 95 58 88 78 76 88 40 89
    line sand 3.4 85 50 81 32
    line sand 3.4 91 50 95 33
    disc ink 81 31 3.2
    disc ink 95 32 3.2
    disc rust 43 57 27
    disc coral 43 57 23.5
    curve cream 4.4 45 58 41 55 38 60 44 65 52 60 49 50 37 48 30 58 37 71 52 72 61 60 57 45
    curve ink 1.6 85 64 89 66 92 62`,
  snake: `
    tone sand
    taper green 15 3 74 24 50 20 26 30 34 48 62 52 76 66 54 82 22 80 10 70
    taper lime 5 1 70 23 50 20 26 30 34 48 62 52 76 66 54 82 22 80
    line red 1.8 88 27 97 30
    line red 1.4 97 30 99 27
    line red 1.4 97 30 99 33
    oval green 77 24 13 9.6 8
    eye 80 20.6 3.3
    curve ink 1.4 80 28.5 85 29.5 88.5 26.5`,
  owl: `
    tone night
    star cream 14 16 4
    star cream 88 22 3.4
    box bark 6 88 88 5 2.5
    use owl-alone 50 50 1`,
  "owl-alone": `
    blob brown 25 46 28 26 50 20 72 26 75 46 73 76 50 90 27 76
    both poly brown 28 34 23 9 46 23
    oval tan 50 68 17 19
    both arc brown 2.2 43 62 5 20 160
    arc brown 2.2 50 70 5 20 160
    both arc brown 2.2 43 78 5 20 160
    both disc cream 38.5 41 12.6
    disc ink 40 41 6.8
    disc ink 60 41 6.8
    disc white 42.4 38 2.4
    disc white 62.4 38 2.4
    poly orange 45 46 55 46 50 55.5
    both blob bark 24 48 17 64 25 82 32 62
    both oval orange 42 89 6 3.2`,
  zebra: `
    tone moss
    box white 28 62 6.5 30 2
    box steel 38 64 6.5 28 2
    box steel 54 64 6.5 28 2
    box white 63 62 6.5 30 2
    box ink 28 87 6.5 5 1
    box ink 38 87 6.5 5 1
    box ink 54 87 6.5 5 1
    box ink 63 87 6.5 5 1
    line ink 2.2 28 74 34.5 74
    line ink 2.2 63 74 69.5 74
    curve ink 2.6 22 52 14 60 15 74
    blob white 21 54 34 45 56 46 70 52 71 64 58 73 36 73 23 67
    taper white 19 13 62 58 74 28
    taper ink 7 4 52 45 62 24 72 11
    leaf white 74 20 72 6 8
    taper white 15 11 74 24 90 38
    disc slate 91 39.5 6.4
    line ink 3.4 32 48 31 68
    line ink 3.4 41 46.5 40 71
    line ink 3.4 50 47 49 71
    line ink 3.2 58 52 66 58
    line ink 3.2 61 43 71 48
    line ink 3.2 66 33 75 38
    line ink 2.4 79 24 77 31
    eye 81 28 3
    disc ink 93 37.5 1.3`,
  butterfly: `
    tone mint
    both blob plum 48 48 41 20 16 9 7 32 24 52
    both blob grape 46 44 39 24 19 15 13 32 26 46
    both blob rose 48 52 25 54 15 72 30 90 45 72
    both disc yellow 25 29 6.6
    both disc cream 30 71 5.6
    oval ink 50 54 4.4 22
    disc ink 50 29 6
    both curve ink 2 49 26 43 11 34 9
    both disc ink 34 9 2.4`,
  starfish: `
    tone sky
    box sand 0 66 100 34
    taper orange 24 10 50 52 50 15
    taper orange 24 10 50 52 85 40
    taper orange 24 10 50 52 72 83
    taper orange 24 10 50 52 28 83
    taper orange 24 10 50 52 15 40
    disc orange 50 52 16
    disc yellow 50 24 3
    disc yellow 50 34 2.4
    both disc yellow 23 42.6 3
    both disc yellow 32.5 45.6 2.4
    both disc yellow 32.5 76 3
    both disc yellow 38 68 2.4
    eyes 50 49 6.5 3.2
    smile 50 57 10`,

  // -------------------------------------------------------------------------
  // People, and what they wear
  // -------------------------------------------------------------------------
  king: `
    tone sky
    blob red 12 102 21 78 40 68 60 68 79 78 88 102
    blob white 28 76 50 86 72 76 69 66 50 74 31 66
    both disc ink 38 76 1.8
    disc ink 50 80 1.8
    oval tan 50 47 20 22
    both disc tan 30 49 4.4
    blob bark 30 47 32 68 50 80 68 68 70 47 60 57 40 57
    eyes 50 44 8 3.1
    oval rose 50 60 6 3
    line tan 3 50 48 50 51
    poly gold 29 33 24 9 38 21 50 5 62 21 76 9 71 33
    box orange 29 30 42 5.5 1.5
    disc red 50 21 3.6
    both disc blue 37 26 2.6
    disc yellow 50 6 3.2
    both disc yellow 24.5 9.5 3.2`,
  queen: `
    tone mint
    blob ink 25 42 24 74 36 88 64 88 76 74 75 42 50 20
    blob plum 14 102 24 80 42 71 58 71 76 80 86 102
    box brown 44 62 12 14 5
    arc gold 3 50 68 13 20 160
    disc red 50 83 3.6
    oval brown 50 47 18 21
    both blob ink 50 25 32 30 29 46 38 37
    eyes 50 46 7.5 3.1
    both line ink 1.4 38.5 43 35.5 41
    oval rose 50 58.5 5.4 2.4
    both disc coral 37 54 3
    poly gold 32 27 28 10 41 19 50 5 59 19 72 10 68 27
    box orange 32 24 36 5 1.5
    disc teal 50 17 3.2
    both disc yellow 28.5 10 2.6
    disc yellow 50 6 2.8`,
  hat: `
    tone honey
    oval navy 50 73 43 12
    oval blue 50 71 43 10.5
    blob blue 25 71 29 36 38 25 62 25 71 36 75 71 50 76
    leaf red 60 64 86 18 15
    line cream 1.8 61 62 82 26
    curve gold 9 26.5 61 50 67 73.5 61
    star yellow 34 64 5`,
  dress: `
    tone ice
    both oval rose 31 31 10 7.5 -32
    poly rose 36 24 64 24 63 50 37 50
    blob rose 38 48 62 48 74 68 84 88 50 92 16 88 26 68
    both leaf cream 50 25 36 29 9
    curve pink 5 18 85 50 90 82 85
    box plum 36.5 46 27 6.5 2
    disc cream 38 64 2.8
    disc cream 52 60 2.8
    disc cream 64 68 2.8
    disc cream 46 76 2.8
    disc cream 30 78 2.8
    disc cream 60 80 2.8
    disc cream 74 80 2.8`,
  coat: `
    tone cream
    both poly teal 34 17 26 20 9 62 21 67 35 40
    both poly gold 10.4 58.5 7.6 66 19 71 22.4 63.4
    blob teal 33 16 50 14 67 16 70 40 78 92 50 94 22 92 30 40
    line pine 2 50 34 50 93
    both poly pine 50 38 38 12 29 24 40 42
    disc gold 56 48 3.2
    disc gold 56 61 3.2
    disc gold 56 74 3.2
    both box pine 30 66 14 4.4 2`,

  // -------------------------------------------------------------------------
  // Out of doors
  // -------------------------------------------------------------------------
  sun: `
    tone sky
    star gold 50 50 45 14 0.72
    disc yellow 50 50 28
    eyes 50 46 10 3.6
    smile 50 54 16
    both disc orange 33 55 4.4`,
  moon: `
    tone night
    disc yellow 44 52 35
    disc night 60 43 29
    star cream 74 22 7
    star cream 88 50 4.4
    star cream 84 78 4.4
    eye 22 55 3.4
    curve ink 2 24 66 30 69 35 66`,
  star: `
    tone night
    star yellow 50 53 41 5 0.52
    eyes 50 50 7.5 3.4
    smile 50 57 12
    star cream 13 17 4.4
    star cream 87 16 3.6
    star cream 88 86 3.6`,
  rain: `
    tone ice
    disc slate 31 37 15
    disc slate 71 37 14
    disc grey 38 33 15
    disc grey 54 26 19
    disc grey 68 37 14
    box grey 22 35 60 16 8
    line blue 4.4 29 60 25 70
    line blue 4.4 46 60 42 70
    line blue 4.4 63 60 59 70
    line blue 4.4 79 60 75 70
    line blue 4.4 38 77 34 87
    line blue 4.4 55 77 51 87
    line blue 4.4 71 77 67 87`,
  rainbow: `
    tone ice
    arc red 7 50 78 41 180 360
    arc orange 7 50 78 34.5 180 360
    arc yellow 7 50 78 28 180 360
    arc green 7 50 78 21.5 180 360
    arc blue 7 50 78 15 180 360
    arc plum 6 50 78 9 180 360
    both disc white 10 82 9
    both disc white 22 76 11
    both disc white 34 83 9
    both box white 8 80 30 11 5`,
  tree: `
    tone sky
    box moss 0 86 100 14
    use tree-alone 50 50 1`,
  "tree-alone": `
    poly bark 42 90 45 56 55 56 58 90
    both disc pine 31 48 17
    disc pine 50 32 23
    disc green 50 36 22
    both disc green 33 45 15
    disc green 50 52 16
    disc moss 42 30 8
    disc moss 60 44 6
    disc moss 33 46 5`,
  plant: `
    tone sand
    leaf green 50 60 18 28 17
    leaf green 50 60 82 28 17
    leaf moss 50 62 8 50 14
    leaf moss 50 62 92 50 14
    leaf moss 50 62 50 8 20
    line pine 1.6 50 58 50 18
    both line pine 1.6 48 58 25 34
    poly coral 31 62 69 62 63 91 37 91
    box rust 27 56 46 10 3`,
  sunflower: `
    tone sky
    box moss 0 90 100 10
    line green 5.5 50 50 50 93
    leaf green 50 82 22 66 14
    leaf green 50 86 78 70 14
    use flower-head 50 50 1`,
  "flower-head": `
    star gold 50 36 34 12 0.62 15
    star yellow 50 36 34 12 0.62
    disc bark 50 36 15
    disc brown 50 36 11
    disc bark 46 33 1.8
    disc bark 54 33 1.8
    disc bark 50 39 1.8
    disc bark 44 40 1.8
    disc bark 56 40 1.8`,
  apple: `
    tone mint
    blob red 50 33 65 27 82 38 80 64 65 87 50 83 35 87 20 64 18 38 35 27
    curve bark 4.4 50 36 50 25 56 15
    leaf green 53 24 80 14 17
    oval coral 32 47 5 10 18`,
  plum: `
    tone honey
    oval plum 50 58 29 32
    curve night 2 54 28 43 48 47 78
    oval grape 34 46 5.4 10 18
    curve bark 4 50 30 52 19 60 13
    leaf green 53 23 84 15 17`,
  egg: `
    tone sky
    blob white 50 12 67 30 71 50 50 70 29 50 33 30
    oval cream 42 32 4.4 8 18
    poly coral 27 50 73 50 62 74 38 74
    box coral 45 72 10 10
    oval coral 50 85 18 5.4
    curve yellow 3 31 58 50 62 69 58`,
  log: `
    tone lime
    box moss 0 74 100 26
    line brown 6 38 46 31 28
    leaf green 31 30 14 20 12
    leaf green 32 30 42 14 12
    box brown 12 42 66 34 16
    line bark 2 22 53 50 53
    line bark 2 30 64 58 64
    oval tan 76 59 11 17
    oval brown 76 59 7.4 12
    oval tan 76 59 5 8.4
    oval brown 76 59 2.2 3.8`,
  lake: `
    tone sky
    disc yellow 80 18 9
    blob green -10 60 16 28 44 56 20 70
    blob pine 36 60 64 34 104 58 70 70
    box moss 0 52 100 48
    blob blue 6 74 24 60 52 57 84 62 95 75 72 89 34 91
    curve ice 2.6 24 72 32 69 40 72
    curve ice 2.6 50 80 58 77 66 80
    curve ice 2.6 56 67 63 64.5 70 67
    line pine 2.2 86 90 86 58
    line pine 2.2 93 92 93 64
    oval bark 86 56 2.8 7
    oval bark 93 62 2.6 6.4
    leaf pine 88 90 80 66 5`,
  shell: `
    tone sky
    box sand 0 70 100 30
    blob rose 38 82 62 82 65 91 50 93 35 91
    blob pink 50 86 21 66 13 42 29 20 50 13 71 20 87 42 79 66
    line rose 2.6 50 82 50 18
    both line rose 2.6 47 82 33 25
    both line rose 2.6 44 81 20 40`,
  web: `
    tone night
    line steel 1.6 50 6 50 90
    line steel 1.6 8 48 92 48
    both line steel 1.6 20 18 80 78
    line steel 1.6 62 48 58.5 56.5 50 60 41.5 56.5 38 48 41.5 39.5 50 36 58.5 39.5 62 48
    line steel 1.6 74 48 67 65 50 72 33 65 26 48 33 31 50 24 67 31 74 48
    line steel 1.6 86 48 75.5 73.5 50 84 24.5 73.5 14 48 24.5 22.5 50 12 75.5 22.5 86 48
    line steel 1.4 71 65 71 76
    curve coral 1.8 71 80 80 74 84 82
    curve coral 1.8 71 82 81 80 84 89
    curve coral 1.8 71 84 79 86 80 94
    curve coral 1.8 71 80 62 74 58 82
    curve coral 1.8 71 82 61 80 58 89
    curve coral 1.8 71 84 63 86 62 94
    disc coral 71 82 8
    eyes 71 80.4 3 2.3
    smile 71 84.6 4.4`,
  snowman: `
    tone sky
    box white 0 82 100 18
    line bark 3 34 60 13 46
    line bark 3 66 60 87 46
    line bark 2.4 17 49 11 53
    line bark 2.4 83 49 89 53
    disc ice 50 69 23
    disc white 49 68 21.5
    disc ice 50 39 17
    disc white 49.4 38.4 16
    box ink 38 9 24 17 2
    box ink 31 22 38 5.5 2.6
    box red 38 17.5 24 5
    eyes 49 35 5.6 2.6
    poly orange 48 39 66 43 48 44.6
    curve ink 1.8 43 47 48 49.6 54 48
    line red 7 60 55 65 70
    curve red 7 35 51 50 57 65 51
    disc ink 49 68 2.4
    disc ink 49 78 2.4`,
  wing: `
    tone sky
    leaf white 80 30 5 20 15
    leaf ice 80 34 5 36 15
    leaf white 80 38 9 51 15
    leaf ice 80 42 17 66 15
    leaf white 80 46 28 79 15
    leaf ice 80 48 42 88 14
    leaf white 82 48 57 90 13
    blob steel 90 22 66 20 42 32 48 46 64 58 82 62 92 44
    curve white 2.4 80 32 66 34 56 42
    curve white 2.4 84 42 74 46 68 54`,
  well: `
    tone sky
    box moss 0 84 100 16
    both box brown 23 34 6 32
    line cream 2 50 34 50 48
    poly tan 42 46 58 46 55 59 45 59
    arc bark 1.8 50 47 7 180 360
    poly red 10 40 50 11 90 40
    poly coral 18 40 50 17 82 40
    box red 10 37 80 5 2
    box stone 17 61 66 29 4
    oval slate 50 62 29 4
    box grey 17 58 66 6 3
    box steel 22 69 15 7 2
    box steel 42 69 15 7 2
    box steel 62 69 15 7 2
    box steel 30 79 15 7 2
    box steel 52 79 15 7 2`,
  hut: `
    tone sky
    box moss 0 82 100 18
    box sand 23 48 54 38 3
    box brown 41 58 18 28 9
    disc gold 54 73 1.8
    disc blue 30.5 64 4.6
    disc blue 69.5 64 4.6
    poly gold 7 55 50 10 93 55 84 59 74 55 66 59 58 55 50 59 42 55 34 59 26 55 16 59
    line honey 2.6 50 16 50 52
    both line honey 2.6 45 22 32 50
    both line honey 2.6 40 27 17 52
    disc brown 50 12 4`,
  shed: `
    tone honey
    box moss 0 84 100 16
    box brown 20 38 54 50
    line bark 1.8 30 40 30 87
    line bark 1.8 64 40 64 87
    poly plum 11 42 18 24 77 31 83 45
    box tan 38 50 20 38 1
    line brown 2 40 86 56 53
    line brown 2 40 53 56 53
    line brown 2 40 86 56 86
    disc ink 54.5 70 1.8
    line tan 4 88 60 84 34
    line bark 4 79 34 89 33
    blob slate 83 58 94 57 95 72 90 80 85 73`,
  swing: `
    tone sky
    box moss 0 86 100 14
    curve bark 9 -4 16 40 11 104 14
    disc green 8 10 14
    disc green 92 8 15
    disc moss 20 6 9
    disc moss 80 6 9
    line tan 2.6 31 13 31 66
    line tan 2.6 69 13 69 66
    box red 24 64 52 8 3
    box coral 24 64 52 3.4 1.7`,

  // -------------------------------------------------------------------------
  // To ride in
  // -------------------------------------------------------------------------
  van: `
    tone ice
    box grey 0 84 100 16
    box teal 6 28 60 48 6
    poly teal 62 38 79 38 92 57 92 76 62 76
    poly sky 68 43 77 43 86 57 68 57
    box pine 6 68 86 8 3
    star yellow 35 48 11
    disc yellow 89 63 3
    disc ink 27 78 11
    disc steel 27 78 5
    disc ink 73 78 11
    disc steel 73 78 5`,
  bus: `
    tone lime
    box grey 0 84 100 16
    box red 4 22 92 54 8
    box ice 10 30 15 16 2.5
    box ice 28.5 30 15 16 2.5
    box ice 47 30 15 16 2.5
    box yellow 4 54 64 5.5
    box ice 71 30 17 40 2.5
    line red 2 79.5 30 79.5 70
    disc yellow 92.5 64 2.8
    disc ink 24 78 10
    disc steel 24 78 4.6
    disc ink 62 78 10
    disc steel 62 78 4.6`,
  car: `
    tone honey
    box grey 0 82 100 18
    blob blue 5 72 8 56 26 50 38 32 64 32 76 50 93 56 95 72
    box blue 5 60 90 14 6
    poly ice 33 50 41 37 51 37 51 50
    poly ice 55 50 55 37 64 37 71 50
    line navy 1.8 53 52 53 70
    box yellow 90 60 5 5 2
    disc ink 26 74 11
    disc steel 26 74 5
    disc ink 74 74 11
    disc steel 74 74 5`,
  boat: `
    tone ice
    box blue 0 64 100 36
    line bark 3.4 50 50 50 14
    poly gold 51 15 78 23 51 32
    poly red 6 46 94 46 80 80 20 80
    poly white 6 46 94 46 91.6 53 8.4 53
    line tan 4 62 40 82 80
    oval tan 85 86 4.6 8 -28
    curve sky 4 -4 78 10 73 24 78 38 73 52 78 66 73 80 78 94 73 106 78
    curve sky 4 8 91 20 87 32 91 44 87 56 91`,
  sail: `
    tone sky
    box blue 0 86 100 14
    line bark 4.6 44 5 44 88
    blob white 47 8 72 34 82 72 47 73
    blob red 47 26 64 28 74 42 47 42
    blob red 47 56 80 57 82 71 47 73
    blob coral 41 16 30 38 13 72 41 72
    poly brown 12 80 90 80 82 94 22 94`,
  train: `
    tone mint
    disc white 24 14 8
    disc white 34 10 6
    disc white 13 20 6
    box slate 0 87 100 4
    box slate 27 26 11 22 2
    box gold 24.5 22 16 6 2
    box red 20 42 48 30 6
    oval gold 52 42 6.4 6.4
    box red 60 26 30 46 3
    box plum 56 20 38 8 3
    box ice 68 34 15 15 2.5
    box gold 38 42 4 30
    poly gold 20 72 20 86 8 86
    box ink 18 70 72 6
    disc ink 34 79 9
    disc coral 34 79 4
    disc ink 54 79 9
    disc coral 54 79 4
    disc ink 77 77 11
    disc coral 77 77 5`,

  // -------------------------------------------------------------------------
  // In the house
  // -------------------------------------------------------------------------
  bed: `
    tone lilac
    box brown 7 26 8 62 3
    box brown 85 46 8 42 3
    box bark 12 66 76 12 2
    box white 14 54 72 15 5
    blob white 15 44 24 40 36 42 38 54 28 58 15 56
    blob coral 36 49 60 45 86 51 86 72 60 74 36 72
    curve pink 4 37 53 60 49 85 55
    star yellow 50 63 5
    star yellow 70 64 5`,
  box: `
    tone mint
    poly brown 18 44 50 34 82 44 50 54
    poly sand 18 44 50 34 43 20 9 30
    poly sand 82 44 50 34 57 20 91 30
    poly tan 18 44 50 54 50 92 18 80
    poly honey 50 54 82 44 82 80 50 92
    poly sand 18 44 50 54 38 66 4 54
    poly cream 82 44 50 54 62 66 96 54`,
  jug: `
    tone cream
    arc blue 7 70 50 15 -100 100
    poly blue 33 24 18 17 32 42
    blob blue 30 26 68 26 69 46 74 66 64 86 36 86 26 66 31 46
    oval ice 49 27 19 5
    curve white 6 27.5 62 50 67 72.5 62
    curve sky 4 38 38 35 50 34 56`,
  mug: `
    tone sky
    arc red 7 68 59 13 -95 95
    box red 24 36 46 48 7
    oval coral 47 37 23 6
    oval bark 47 37.6 19 4
    star yellow 47 62 11
    curve white 3.6 38 27 34 20 40 14 36 7
    curve white 3.6 55 27 51 20 57 14 53 7`,
  cup: `
    tone rose
    oval white 48 82 36 8
    oval steel 48 81 20 4
    arc white 5.6 75 54 11 -100 110
    blob white 20 42 76 42 73 62 60 79 36 79 23 62
    oval steel 48 42 28 7
    oval tan 48 43 24 5
    disc blue 42 61 3.4
    disc blue 54 61 3.4
    disc blue 48 56 3.4
    disc blue 48 66 3.4
    disc yellow 48 61 3
    curve cream 3.4 40 31 36 25 41 19 37 13
    curve cream 3.4 56 31 52 25 57 19 53 13`,
  jar: `
    tone honey
    box ice 27 28 46 62 10
    box plum 30 44 40 43 8
    line white 3 34 36 34 42
    box cream 32 54 36 20 3
    disc plum 50 65 5.6
    leaf green 51 60 60 57 5
    box red 28 17 44 13 4
    box coral 28 17 44 5 2.5`,
  pan: `
    tone mint
    line bark 10 60 42 92 14
    disc slate 40 60 32
    disc ink 40 60 27
    disc slate 40 61 25
    arc grey 3.4 40 61 19 190 255`,
  spoon: `
    tone pink
    line grey 7.5 44 44 84 90
    oval grey 32 28 17 23 -40
    oval steel 32 28 13 19 -40
    arc white 3 31 27 9 170 260`,
  brush: `
    tone mint
    line honey 3.6 44 46 42 74
    line gold 3.6 49 46 47.6 75
    line honey 3.6 54 46 53.2 76
    line gold 3.6 59 46 58.8 76
    line honey 3.6 64 46 64.4 76
    line gold 3.6 69 46 70 76
    line honey 3.6 74 46 75.6 75
    line gold 3.6 79 46 81.2 74
    line honey 3.6 84 46 86.8 73
    line plum 11 11 40 40 40
    box plum 34 30 57 21 9
    box bark 37 47 51 6 3
    line grape 3.4 42 36 82 36
    disc mint 11 40 2.4`,
  pen: `
    tone cream
    curve blue 3 24 76 34 88 42 78 52 90 62 80 74 88 86 82
    poly gold 45 60 36 51 23 77
    line navy 11 50 46 43.5 53
    line blue 13 82 14 52 44
    line gold 13 62 34 59 37
    line steel 2.8 85 20 68 38`,
  fan: `
    tone sky
    pie rose 50 86 66 214 232
    pie cream 50 86 66 232 250
    pie rose 50 86 66 250 270
    pie cream 50 86 66 270 290
    pie rose 50 86 66 290 308
    pie cream 50 86 66 308 326
    arc gold 4 50 86 56 214 326
    pie tan 50 86 26 214 326
    line bark 2.4 50 86 28.4 71.5
    line bark 2.4 50 86 41 61.5
    line bark 2.4 50 86 50 60
    line bark 2.4 50 86 59 61.5
    line bark 2.4 50 86 71.6 71.5
    disc plum 50 86 5`,
  drum: `
    tone sky
    line tan 4.4 16 10 46 38
    line tan 4.4 86 8 60 38
    disc tan 46 38 4
    disc tan 60 38 4
    oval red 50 78 34 11
    box red 16 46 68 32
    line cream 2.6 17 52 27 85 38 57 50 88 62 57 73 85 83 52
    curve gold 6 16 76 32 85 50 88 68 85 84 76
    oval gold 50 46 34.6 12
    oval cream 50 45 29.6 9
    line tan 4.4 16 10 40 36
    disc tan 41 37 4
    line tan 4.4 86 8 62 36
    disc tan 61 37 4`,
  rug: `
    tone mint
    line cream 2.6 24 30 24 23
    line cream 2.6 34 30 34 23
    line cream 2.6 45 30 45 23
    line cream 2.6 55 30 55 23
    line cream 2.6 66 30 66 23
    line cream 2.6 76 30 76 23
    line cream 3 8 76 7 85
    line cream 3 25 76 24.6 85
    line cream 3 41 76 41 85
    line cream 3 59 76 59 85
    line cream 3 75 76 75.4 85
    line cream 3 92 76 93 85
    poly plum 21 28 79 28 96 78 4 78
    poly gold 26 33 74 33 88 73 12 73
    poly coral 31 38 69 38 80 68 20 68
    poly gold 50 42 65 53 50 64 35 53
    poly plum 50 46.5 58.6 53 50 59.5 41.4 53`,
  umbrella: `
    tone ice
    line bark 4 50 44 50 82
    arc bark 4 42.5 82 7.5 0 170
    line bark 3.6 50 6 50 16
    pie red 50 52 41 180 360
    pie yellow 50 52 41 216 252
    pie yellow 50 52 41 288 324
    line gold 1.6 50 12 50 50
    both oval ice 17.2 54 8.6 6
    both oval ice 33.6 54 8.6 6
    oval ice 50 54 8.6 6
    line bark 4 50 48 50 60`,
  balloon: `
    tone sky
    curve slate 2 50 72 45 80 55 88 50 99
    poly red 44 74 56 74 50 65
    blob red 50 9 70 18 76 38 66 58 50 69 34 58 24 38 30 18
    oval coral 38 27 5.4 10 26`,
  cake: `
    tone sky
    oval steel 50 86 38 6
    box honey 17 46 66 38 5
    box white 17 63 66 6
    disc rose 24 54 6.6
    disc rose 37 57 6.6
    disc rose 50 55 6.6
    disc rose 63 58 6.6
    disc rose 76 54 6.6
    box rose 17 38 66 16 8
    disc red 30 34 6
    disc red 50 32 6
    disc red 70 34 6
    curve bark 1.6 30 29 32 23 37 20
    curve bark 1.6 50 27 52 21 57 18
    curve bark 1.6 70 29 72 23 77 20`,
  cupcake: `
    tone lilac
    disc red 50 17 7.4
    curve bark 2 50 11 53 5 59 3
    oval pink 50 32 14 10
    oval rose 50 42 21 9.4
    oval pink 50 52 28 10
    poly teal 26 56 74 56 65 92 35 92
    both line mint 3 34 58 39.5 90
    both line mint 3 43.6 58 45.6 90
    line yellow 2.4 40 43 43 45
    line blue 2.4 58 41 61 39
    line yellow 2.4 63 53 66 51
    line blue 2.4 34 53 37 55
    line green 2.4 50 51 53 53
    line green 2.4 45 31 48 30`,
  soap: `
    tone sky
    oval white 50 82 40 9
    oval steel 50 81 33 6
    box rose 18 48 64 30 13
    box pink 18 45 64 28 13
    box rose 28 52 44 14 7
    box pink 30 54 40 10 5
    disc ice 27 31 10
    ring white 27 31 10 1.8
    disc ice 52 20 13
    ring white 52 20 13 2
    disc ice 75 34 8
    ring white 75 34 8 1.6
    arc white 2.2 52 20 8 190 260
    arc white 1.8 27 31 6 190 260`,
  rake: `
    tone honey
    box moss 0 86 100 14
    line tan 5.4 50 5 50 64
    line slate 3.4 24 68 24 87
    line slate 3.4 32.7 68 32.7 88
    line slate 3.4 41.4 68 41.4 88
    line slate 3.4 50 68 50 88
    line slate 3.4 58.6 68 58.6 88
    line slate 3.4 67.3 68 67.3 88
    line slate 3.4 76 68 76 87
    box slate 20 61 60 7.5 3
    leaf rust 8 90 24 95 8
    leaf orange 70 94 92 88 9`,
  nail: `
    tone sky
    box brown 0 66 100 24
    box tan 0 66 100 8
    line bark 1.6 10 80 34 80
    line bark 1.6 62 84 90 84
    box slate 45 22 10 46
    box slate 32 13 36 11 4
    box steel 47 26 3 38 1.4
    box steel 35 15.4 24 3 1.4`,
  cog: `
    tone ice
    cog orange 51.5 51.5 42 8 11
    cog gold 50 50 42 8 11
    ring honey 50 50 21 4
    disc ice 50 50 11`,
  wheel: `
    tone lime
    line tan 6 50 18 50 82
    line tan 6 18 50 82 50
    both line tan 6 27.4 27.4 72.6 72.6
    ring brown 50 50 35 11
    ring bark 50 50 40.5 3.4
    disc brown 50 50 11
    disc gold 50 50 5`,
  ring: `
    tone lilac
    ring orange 51 64 24.5 9
    ring gold 50 63 24.5 8
    poly teal 34 13 66 13 77 26 50 47 23 26
    poly sky 34 13 42 26 50 13
    poly ice 50 13 42 26 58 26
    poly sky 50 13 58 26 66 13
    poly ice 42 26 50 47 58 26
    star white 84 14 9 4 0.25
    star white 15 40 7 4 0.25`,
  bell: `
    tone mint
    ring orange 50 15 6.6 4.4
    disc bark 50 84 7.4
    blob gold 50 18 63 25 69 48 80 72 50 74 20 72 31 48 37 25
    box orange 14 68 72 11 5.5
    curve yellow 4 41 32 36 46 33 60`,
  net: `
    tone mint
    line tan 6 9 94 50 50
    blob white 46 38 66 60 88 74 94 52 88 24 72 16
    line grey 1.4 58 44 84 73
    line grey 1.4 65 36 92 66
    line grey 1.4 72 28 94 53
    line grey 1.4 62 57 76 26
    line grey 1.4 71 66 86 26
    line grey 1.4 80 71 93 38
    oval brown 58 32 12 24 42
    oval ice 58 32 8.6 20 42`,
};

const drawn = new Map<string, readonly Layer[]>();

/** What is behind a picture, and its shapes from the back to the front, all on their card. Worked out once. */
export function pictureOf(name: string, written: Written = WORD_ART): { tone: string; layers: readonly Layer[] } {
  const art = written[name];
  if (art === undefined) throw new Error(`There is no picture of ${name}`);
  let layers = drawn.get(name);
  if (!layers) {
    layers = withinCard(layersOf(art, written), CARD_CORNER);
    drawn.set(name, layers);
  }
  return { tone: toneOf(art) ?? inkOf("cream"), layers };
}
