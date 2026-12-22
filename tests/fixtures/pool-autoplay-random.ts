// Repeat the rack and CPU choices in the dedicated Playwright server process.
let seed = 5;
Math.random = () => {
  seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0;
  return seed / 2 ** 32;
};
