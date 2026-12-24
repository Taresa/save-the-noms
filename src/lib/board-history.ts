import type { Board } from "@/lib/queries";
import { responseFlags } from "@/lib/response-history";

/** Response flags for every food provider on the board. */
export function boardResponseFlags(board: Board, nowMs: number) {
  const stillAsking = new Set(
    board.donations.flatMap((d) => (d.status !== "delivered" && d.assignment?.provider ? [`${d.id}:${d.assignment.provider.id}`] : [])),
  );
  return responseFlags(board.requests, stillAsking, nowMs);
}
