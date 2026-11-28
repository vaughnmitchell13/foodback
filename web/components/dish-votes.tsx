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

  const buttonClass = "inline-flex size-8 items-center justify-center rounded-full text-foreground hover:bg-accent aria-pressed:bg-[var(--tray-gold)] aria-pressed:text-[#133e2b] disabled:opacity-40 [@media(pointer:coarse)]:size-11";
  return (
    <div className="shrink-0 text-right">
      <div role="group" aria-label={`Votes for ${name}`} className="inline-flex items-center rounded-full border bg-background p-0.5">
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
        <span aria-live="polite" className="min-w-5 text-center text-xs font-bold tabular-nums">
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
