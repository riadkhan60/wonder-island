/** A save in which Suki's gliders are home, and nothing else is done: the last chapter has just opened. */
import { completeMission, createProgress, findLittleOne, startMission, type Progress } from "@/game/logic/progression";
import { getWorld } from "@/game/world/worlds";

export function invitedProgress(before: Progress = createProgress()): Progress {
  const { littleOnes } = getWorld("airfield").mission;
  const found = littleOnes.reduce((progress, little) => findLittleOne(progress, little.id), startMission(before, "airfield"));
  return completeMission(found, "airfield");
}
