import { curveLab } from "./curve-lab.js";
import { numberSprint } from "./number-sprint.js";
import { numberGrid } from "./number-grid.js";
import { rocketRush } from "./rocket-rush.js";

const GAMES = [curveLab, numberSprint, numberGrid, rocketRush];

export function listGames() {
  return GAMES.map((game) => ({
    id: game.id,
    titleKey: game.titleKey,
    summaryKey: game.summaryKey,
    goalKey: game.goalKey,
    levels: game.levels,
    interaction: game.interaction,
    grades: game.grades || "6-10",
    topic: game.topic || "arithmetic",
    modes: game.modes || ["single", "classroom"],
    art: game.art || "",
  }));
}

export function getGame(id) {
  const game = GAMES.find((item) => item.id === id);
  if (!game) throw new Error(`Unknown game: ${id}`);
  return game;
}
