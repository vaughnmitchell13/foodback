"use client";

import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type VoteProps = {
  offeringId: string;
  name: string;
  canVote: boolean;
  initialScore: number;
  initialVote: number | null;
};

export function DishVotes({ offeringId, name, canVote, initialScore, initialVote }: VoteProps) {
  const [score, setScore] = useState(initialScore);
  const [myVote, setMyVote] = useState(initialVote);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function vote(value: 1 | -1) {
    if (!canVote || pending || (myVote === value && !failed)) return;
    setPending(true);
    setFailed(false);
    try {
      const { data, error } = await createClient().rpc("set_offering_vote", {
        p_offering_id: offeringId,
        p_value: value,
      });
      if (error || typeof data !== "number") throw new Error("Vote was not confirmed");
      setScore(data);
      setMyVote(value);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  const buttonClass = "inline-flex size-9 items-center justify-center rounded border hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background disabled:opacity-40";
  return (
    <div className="shrink-0 text-right">
      <div role="group" aria-label={`Votes for ${name}`} className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`Upvote ${name}`}
          aria-pressed={myVote === 1}
          className={buttonClass}
          disabled={!canVote || pending}
          onClick={() => vote(1)}
        >
          <ThumbsUp size={16} aria-hidden="true" />
        </button>
        <span aria-live="polite" className="min-w-7 text-center text-sm tabular-nums">
          <span className="sr-only">Score: </span>{score}
        </span>
        <button
          type="button"
          aria-label={`Downvote ${name}`}
          aria-pressed={myVote === -1}
          className={buttonClass}
          disabled={!canVote || pending}
          onClick={() => vote(-1)}
        >
          <ThumbsDown size={16} aria-hidden="true" />
        </button>
      </div>
      {failed && <p role="alert" className="max-w-32 text-xs">Couldn’t save your vote. Try again.</p>}
    </div>
  );
}
