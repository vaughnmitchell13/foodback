"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type VoteProps = {
  offeringId: string;
  name: string;
  canVote: boolean;
  initialScore: number;
  initialVote: number | null;
  voteCount: number;
};

export function DishVotes({ offeringId, name, canVote, initialScore: score, initialVote: myVote, voteCount }: VoteProps) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function vote(value: 1 | -1) {
    const nextVote = myVote === value ? null : value;
    if (pending || refreshing || (!canVote && nextVote !== null)) return;
    setPending(true);
    setFailed(false);
    try {
      const { data, error } = await createClient().rpc("set_offering_vote", {
        p_offering_id: offeringId,
        p_value: nextVote,
      });
      if (error || typeof data !== "number") throw new Error("Vote was not confirmed");
      startTransition(() => router.refresh());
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
          title={myVote === 1 ? "Remove your upvote" : "Upvote"}
          aria-pressed={myVote === 1}
          className={buttonClass}
          disabled={(!canVote && myVote !== 1) || pending || refreshing}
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
          title={myVote === -1 ? "Remove your downvote" : "Downvote"}
          aria-pressed={myVote === -1}
          className={buttonClass}
          disabled={(!canVote && myVote !== -1) || pending || refreshing}
          onClick={() => vote(-1)}
        >
          <ThumbsDown size={16} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{voteCount} {voteCount === 1 ? "vote" : "votes"}</p>
      {failed && <p role="alert" className="max-w-32 text-xs">Couldn’t save your vote. Try again.</p>}
    </div>
  );
}
