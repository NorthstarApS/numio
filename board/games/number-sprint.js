import { pick, randInt } from "./rng.js";

export const numberSprint = {
  id: "number-sprint",
  titleKey: "game.sprint.title",
  summaryKey: "game.sprint.summary",
  goalKey: "game.sprint.goal",
  levels: [1, 2, 3, 4],
  interaction: "number",
  grades: "4-7",
  topic: "arithmetic",
  modes: ["single", "versus", "classroom", "team"],
  art: "",
  createRound({ level, seed, rand }) {
    let prompt;
    let answer;
    if (level === 1) {
      const a = randInt(rand, 2, 12);
      const b = randInt(rand, 2, 12);
      prompt = `${a} + ${b}`;
      answer = a + b;
    } else if (level === 2) {
      const a = randInt(rand, 6, 20);
      const b = randInt(rand, 2, a - 1);
      prompt = `${a} − ${b}`;
      answer = a - b;
    } else if (level === 3) {
      const a = randInt(rand, 3, 10);
      const b = randInt(rand, 3, 10);
      prompt = `${a} × ${b}`;
      answer = a * b;
    } else {
      const b = pick(rand, [2, 3, 4, 5, 6, 8, 10]);
      const answerN = randInt(rand, 3, 12);
      prompt = `${b * answerN} ÷ ${b}`;
      answer = answerN;
    }
    return {
      id: `sprint-${seed}-${level}`,
      gameId: "number-sprint",
      level,
      prompt,
      answer,
      public: { prompt, level },
    };
  },
  evaluate(round, answer) {
    const value = Number(String(answer?.value ?? answer).replace(",", "."));
    if (!Number.isFinite(value)) {
      return { correct: false, points: 0, feedbackKey: "game.sprint.feedback.invalid", feedbackVars: {}, solution: String(round.answer) };
    }
    if (value === round.answer) {
      return { correct: true, points: 100, feedbackKey: "game.sprint.feedback.correct", feedbackVars: { answer: String(round.answer) }, solution: String(round.answer) };
    }
    const delta = value - round.answer;
    return {
      correct: false,
      points: 0,
      feedbackKey: delta > 0 ? "game.sprint.feedback.high" : "game.sprint.feedback.low",
      feedbackVars: { answer: String(round.answer) },
      solution: String(round.answer),
    };
  },
};
