import { describe, expect, it } from "vitest";
import { Database } from "@relate/relate";

describe("Relate embedded engine smoke test", () => {
  it("creates and queries connected financial memory nodes", () => {
    const db = Database.open(":memory:");
    const conn = db.connect();

    conn.query(
      "CREATE (g:Goal {goal_id: $gid, title: $title}) " +
        "CREATE (d:Decision {decision_id: $did, amount: $amount}) " +
        "CREATE (d)-[:MOTIVATED_BY]->(g)",
      {
        gid: "goal-1",
        title: "Build wealth over 15 years",
        did: "dec-1",
        amount: 50000,
      }
    );

    const result = conn.query(
      "MATCH (d:Decision)-[:MOTIVATED_BY]->(g:Goal) " +
        "RETURN d.amount AS amount, g.title AS goal"
    );

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toEqual({
      amount: 50000,
      goal: "Build wealth over 15 years",
    });
  });
});
