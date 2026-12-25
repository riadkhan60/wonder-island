# Friendship Field: everybody follows Milo

The request, in the words it was made in: "Now next steo is put everysingle animals from plane world to a big open area follow milo and interact like it will follow millo like a cluster".

After the party at Skylark Airfield everybody goes on to a huge open plain. All 218 animals of the big photograph are there. They run after Milo as one big cluster, close in round him when he stops, and answer what he does. Wherever they run, flowers open, until the whole field is a picture that can only be seen from high above.

## What a child sees and does

1. The balloon sets Milo down in the middle of an empty green plain. "Is anybody here?" Then they come running from all sides, family by family, and gather round him.
2. He runs, and everybody runs after him. He stops, and they close in and look at him. He runs right into them, and they make a lane, let him through and fall in behind.
3. They answer him: they hop when he hops, whoever is nearest says their name, whoever is tapped hops and says hello, and four big picture buttons call all of them at once: Hooray, Line, Shapes, Hug.
4. Flowers open under all those feet. A little round map shows where it is still green. When enough of them are open, the rest opens by itself, the camera goes up, and there is a picture as big as the field: the first one is Milo.
5. The next time a new picture begins with fresh buds. There is no end to it and nothing that has to be done.

## The place

- A third stage of the chapter, `field`, beside `sea` and `party`. It is a world like the others as far as walking, camera and physics go (`createWorld`), without stars, gems, jobs, music boxes or lost little ones. The save goes on saying Skylark Airfield, as in the rest of the chapter.
- A round green plain, about 90 m from the middle to the beach, that rolls so softly that nobody notices a slope. Trees only at the rim, the sea round it. The balloon and its signpost are the only things that stand on it; everybody walks round them.
- It opens when the big photograph has been taken, or at once with a grown-up's "Open every world now". Closed, its ticket says what comes first. The way back is never closed.

## How they follow

- Nobody has a solid body, and nobody can shut Milo in, hold him up or push him.
- Everybody has a radius from their real size and a rank: small ones near Milo, tall ones further out, so nobody stands between him and the camera for good.
- While he runs, each wants to be in a fan beside and behind him, at most as far off as their rank says. They take over his speed the later the further they are from him, so a start and a turn run through the crowd like a wave. Whoever is left far behind runs faster.
- When he stands, places round him are given out once, with the least walking, and everybody goes there, turns to him and stays put. A few small steps of his do not set two hundred animals moving.
- Whoever is in his way steps aside before he gets there.
- They keep apart from each other, from the balloon, the trees and the sea.
- The four dragonflies from Dewdrop Garden fly along overhead.
- Two hundred animals must not cost a phone more than about a millisecond a frame to move.

## How they answer

| What Milo does | What they do |
| --- | --- |
| stops | close in, look at him |
| runs into them | make a lane, then follow |
| hops | hop too, in a wave that runs outwards from him |
| stands near somebody | that one says "I am ...!", with their name on a plate |
| (a tap or click on somebody) | that one hops and says their name |
| Hooray! | arms up, everybody hops three times, a cheer |
| Line | two by two behind him along the very way he went, unwound from the crowd like wool from a ball; again, and they are together again |
| Shapes | a heart, a star, a smiling face, a ring dance in turn, with him in the middle and the camera above; it ends when he walks off, or by itself |
| Hug | one step back, then everybody comes in close, with hearts |
| rests for a while | they doze off; a hop or a step wakes them |

## The flower picture

- The field is laid out in cells. A cell opens when Milo or somebody who is with him is on it, and stays open. Flowers pop up there, and the ground takes on the colour of the picture at that place. As they all come running to him, only the first of each family leaves flowers: nineteen paths from all sides, and the rest of the field is for the child to open.
- A picture is a function from a place to a colour. There are several, and they come in turn: Milo, a butterfly, a whale, a heart with a rainbow.
- When nearly half of it is open (45 %, a minute or two of running) the rest opens in a wave from Milo outwards. The camera goes up until the whole field is in the picture, a rainbow stands over it, everybody cheers. Then the camera comes down again.
- What is open is kept with the progress. After a picture is done, the next visit begins with fresh buds and the next picture.
- Nobody counts seconds, nobody can lose anything.

## Camera

- Further away and higher than on the islands, so that the crowd is in the picture: about 18 m, 0.65 rad down, more on upright phones. Pinch and wheel go from close up to the whole crowd.
- For a shape and for the finished picture the camera glides up by itself and comes back; whoever prefers less motion gets a cut. It never rolls, and never turns faster than 180 degrees a second.

## On the screen

- The little round map with Milo as a dot, which fills with the picture's colours.
- Four round buttons with pictures and one word each, keys 1 to 4, along the bottom between the stick and the jump button, or above them on an upright phone.
- The name plate of the party.
- No other numbers but one: how many are with him.

## Sound

A tune of its own in C major, the soft patter of many feet that swells as they run, a whistle for the calls, a cheer, an "aww", and a note for the flowers. Everything is made by the script, as all sounds of the game are.

## What is kept

- `progress.chapter.field`: which picture, which cells, how many pictures are done.
- Two new stickers: everybody follows Milo; the first picture. No points: the 10,000 points and 105 levels stay as they are.
- Old saves go on working.

## Limits

- At most 150 draw calls and 400,000 triangles in any picture, high graphics, 1280×720.
- Everything in the project's own rules holds: nothing hurts, no visible timers, nothing is lost, nothing flashes, no words that say "wrong", works by touch, mouse and keyboard, with less motion, and with the voice off.

## Not in it

No stars, no games with rounds, no new animals, no choosing who comes along, no other players.
