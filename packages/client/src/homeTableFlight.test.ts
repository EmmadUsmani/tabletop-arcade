import { roomGameSchema } from "@tabletop-arcade/shared";
import { describe, expect, test } from "vitest";
import { homeTablePose, sampleHomeTableFlight } from "./homeTableFlight";

describe("home table camera", () => {
  test.each(roomGameSchema.options)(
    "flies from %s to each other table and parks at its camera pose",
    (game) => {
      const from = homeTablePose(game);
      for (const destination of roomGameSchema.options.filter(
        (option) => option !== game,
      )) {
        const pose = homeTablePose(game);
        const to = homeTablePose(destination);
        sampleHomeTableFlight(from, to, 0, pose);
        expect(pose).toEqual(from);

        sampleHomeTableFlight(from, to, 0.5, pose);
        expect(pose.target.distanceTo(from.target)).toBeCloseTo(
          from.target.distanceTo(to.target) / 2,
        );
        expect(pose.position.y).toBeGreaterThan(
          Math.max(from.position.y, to.position.y),
        );

        sampleHomeTableFlight(from, to, 1, pose);
        expect(pose.position.distanceTo(to.position)).toBeCloseTo(0);
        expect(pose.target.distanceTo(to.target)).toBeCloseTo(0);
      }
    },
  );
});
