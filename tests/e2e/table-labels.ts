import { expect, type Page } from "@playwright/test";

export async function expectReadableTableLabels(page: Page, count: number) {
  const labels = page.locator(".table-label");
  await expect(labels).toHaveCount(count);
  await expect
    .poll(() =>
      labels.evaluateAll((elements) => {
        const boxes = elements.map((element) => ({
          name: element.textContent,
          box: element.getBoundingClientRect(),
        }));
        const hud = Array.from(
          document.querySelectorAll(
            ".room-identity, .room-tools, .blackjack-controls",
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
      }),
    )
    .toEqual([]);
}
