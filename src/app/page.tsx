import { GameLoader } from "@/components/GameLoader";
import { ABOUT } from "@/game/config/about";

export default function Home() {
  return (
    <main>
      <h1 className="sr-only">{ABOUT.heading}</h1>
      <GameLoader />
    </main>
  );
}
