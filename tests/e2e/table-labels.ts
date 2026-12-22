import { expect, type Page } from "@playwright/test";

export async function expectReadableTableLabels(
  page: Page,
  expected: number | { dealtSeats: number },
) {
  const labels = page.locator(".table-label");
  await expect
    .poll(() =>
      labels.evaluateAll((elements, expected) => {
        let count: number;
        if (typeof expected === "number") {
          count = expected;
        } else {
          const seats = elements.filter((element) =>
            element.classList.contains("table-seat-label"),
          ).length;
          const hands = document.querySelectorAll(
            '[aria-label="Player hands"] .blackjack-hand [aria-label="Cards"]',
          ).length;
          if (seats !== expected.dealtSeats || hands < seats) {
            return [`Expected ${expected.dealtSeats} dealt seats`];
          }
          count = 1 + seats + hands;
        }
        if (elements.length !== count) {
          return [`Expected ${count} table labels, found ${elements.length}`];
        }
        if (
          elements.some(
            (element) =>
              !(element instanceof HTMLElement) || !element.style.translate,
          )
        ) {
          return ["Waiting for table labels to be positioned"];
        }
        const boxes = elements.map((element) => ({
          name: element.textContent,
          box: element.getBoundingClientRect(),
        }));
        const hud = Array.from(
          document.querySelectorAll(
            ".room-identity, .room-tools, .blackjack-controls, .blackjack-scoreboard",
          ),
          (element) => ({
            name: element.textContent,
            box: element.getBoundingClientRect(),
          }),
        );
        return boxes.flatMap(({ name, box }, index) => {
          const problems = [];
          if (
            !box.width ||
            !box.height ||
            box.left < 0 ||
            box.top < 0 ||
            box.right > window.innerWidth ||
            box.bottom > window.innerHeight
          ) {
            problems.push(`"${name}" is clipped`);
          }
          for (const { name: otherName, box: other } of [
            ...hud,
            ...boxes.slice(index + 1),
          ]) {
            if (
              box.left < other.right &&
              box.right > other.left &&
              box.top < other.bottom &&
              box.bottom > other.top
            ) {
              problems.push(`"${name}" overlaps "${otherName}"`);
            }
          }
          return problems;
        });
      }, expected),
    )
    .toEqual([]);
}
