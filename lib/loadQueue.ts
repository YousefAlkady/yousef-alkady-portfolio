// One line for every heavy file. Loading them all at once made them fight for bandwidth, so the scene the visitor was
// looking at arrived last. Now they go two at a time, in the order the scroll reaches them.
type Job = { run: () => Promise<unknown>; prio: number };
const jobs: Job[] = [];
let busy = 0;
let hubFirst = false;

/** Lower runs first. Clips are 1-9, galaxy models 10+. */
export const PRIO = { h1: 1, h2: 2, h4b: 3, planet: 10, extra: 20 } as const;

// "Skip to the galaxy", or arriving on /#hub: the models jump ahead of the film
if (typeof window !== "undefined") {
  hubFirst = location.hash === "#hub";
  window.addEventListener("stage:warm", () => { hubFirst = true; });
}

const rank = (j: Job) => (hubFirst && j.prio < 10 ? j.prio + 100 : j.prio);
const next = () => {
  if (busy >= 2 || !jobs.length) return;
  jobs.sort((a, b) => rank(a) - rank(b));
  busy++;
  jobs.shift()!.run().catch(() => {}).finally(() => { busy--; next(); });
  next();
};
export function enqueue(prio: number, run: () => Promise<unknown>) {
  jobs.push({ prio, run });
  queueMicrotask(next); // let everything asked for in this tick line up before picking
}
