"use client";

import { useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { getDishComments, type CommentPage } from "@/lib/dish-comments";

const buttonStyle = "rounded-md border px-3 py-2 text-sm font-semibold disabled:opacity-50";
const postedDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short",
});

export function DishComments({ offeringId, initial }: { offeringId: string; initial: CommentPage | null }) {
  const [page, setPage] = useState(initial);
  const [loadError, setLoadError] = useState(!initial);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [posting, setPosting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const submission = useRef<string | null>(null);

  async function loadMore() {
    setLoading(true);
    try {
      const next = await getDishComments(createClient(), offeringId, page?.comments.at(-1)?.comment_id);
      setPage({ comments: [...(page?.comments ?? []), ...next.comments], hasMore: next.hasMore });
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (posting || !body.trim() || !acknowledged) return;
    setPosting(true);
    setFeedback("");
    try {
      submission.current ??= crypto.randomUUID();
      const { error } = await createClient().rpc("submit_offering_comment", {
        p_offering_id: offeringId, p_body: body.trim(), p_acknowledged_version: 1,
        p_submission_id: submission.current,
      });
      if (error) throw new Error("Submission failed");
      submission.current = null;
      setBody("");
      setAcknowledged(false);
      setFeedback("Your comment was submitted for review.");
    } catch {
      setFeedback("Couldn’t confirm your submission. You can try again.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <section className="space-y-4 border-t pt-5" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="text-xl font-semibold">Dish comments</h2>
      {page?.comments.length === 0 && <p className="text-sm text-muted-foreground">No published comments yet.</p>}
      {Boolean(page?.comments.length) && (
        <ul className="space-y-3">
          {page?.comments.map(comment => (
            <li key={comment.comment_id} className="border-b pb-3">
              <time dateTime={comment.posted_at} className="text-xs text-muted-foreground">{postedDate.format(new Date(comment.posted_at))}</time>
              <p className="whitespace-pre-wrap break-words">{comment.body}</p>
            </li>
          ))}
        </ul>
      )}
      {loadError && <p role="alert" className="text-sm">Couldn’t load comments.</p>}
      {(loadError || page?.hasMore) && <button type="button" className={buttonStyle} disabled={loading} onClick={loadMore}>
        {loading ? "Loading…" : loadError ? "Retry loading comments" : "Show older comments"}
      </button>}
      <form className="max-w-xl space-y-3" onSubmit={submit}>
        <label htmlFor="dish-comment" className="block text-sm font-semibold">Comment on this dish</label>
        <textarea id="dish-comment" className="block w-full rounded-md border bg-background p-2"
          rows={3} maxLength={500} required disabled={posting} value={body}
          onChange={event => { setBody(event.target.value); submission.current = null; setFeedback(""); }} />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" required checked={acknowledged} disabled={posting}
            onChange={event => setAcknowledged(event.target.checked)} />
          <span>I understand that my comment is anonymous to other students, and Foodback admins can review my account email and identify me as its author.</span>
        </label>
        <button type="submit" className={buttonStyle} disabled={posting || !acknowledged || !body.trim()}>
          {posting ? "Submitting…" : "Submit for review"}
        </button>
        <p role="status" className="text-sm">{feedback}</p>
      </form>
    </section>
  );
}
