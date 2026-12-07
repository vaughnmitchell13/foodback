"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { getDishComments, type CommentPage } from "@/lib/dish-comments";

const buttonStyle = "rounded-md border px-3 py-2 text-sm font-semibold disabled:opacity-50";
const postedDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short",
});

type Receipt = { status: "pending" | "rejected" | "published"; reason: string | null; body: string | null };

function receiptMessage(receipt: Receipt) {
  if (receipt.status === "published") return "Your latest comment was published.";
  if (receipt.reason === "legacy") return "Your earlier comment is private. To use automatic screening, submit it again with the updated notice.";
  if (receipt.status === "pending") return "Your latest comment is private while screening is in progress.";
  if (receipt.reason === "contact") return "Your comment was kept private because it contains contact details. Please remove them before resubmitting.";
  if (receipt.reason === "spam") return "This repeats a recent comment and was kept private.";
  if (receipt.reason === "content") return "Your comment was kept private after content screening. You can revise it and try again.";
  return "Your latest comment was kept private.";
}

export function DishComments({ offeringId, initial }: { offeringId: string; initial: CommentPage | null }) {
  const [page, setPage] = useState(initial);
  const [loadError, setLoadError] = useState(!initial);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [posting, setPosting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [receiptError, setReceiptError] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [lastChecked, setLastChecked] = useState("");
  const [statusRefresh, setStatusRefresh] = useState(0);
  const submission = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let checks = 0;
    const client = createClient();
    async function check() {
      setCheckingStatus(true);
      try {
        const { data, error } = await client.rpc("read_my_comment_status", { p_offering_id: offeringId })
          .returns<Receipt[]>();
        if (cancelled) return;
        if (error || !Array.isArray(data)) throw new Error("Status unavailable");
        const latest = data[0] ?? null;
        setReceipt(latest);
        setReceiptError(false);
        if (latest?.status === "pending" && latest.reason !== "legacy") {
          setLastChecked(new Date().toLocaleTimeString());
        }
        if (latest?.status === "published" && (checks > 0 || statusRefresh > 0)) {
          const updated = await getDishComments(client, offeringId).catch(() => null);
          if (!cancelled && updated) { setPage(updated); setLoadError(false); }
        }
        if (latest?.status === "pending" && latest.reason !== "legacy" && ++checks < 6) {
          timer = setTimeout(check, 30_000);
        }
      } catch {
        if (!cancelled) setReceiptError(true);
      } finally {
        if (!cancelled) setCheckingStatus(false);
      }
    }
    void check();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [offeringId, statusRefresh]);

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
        p_offering_id: offeringId, p_body: body.trim(), p_acknowledged_version: 2,
        p_submission_id: submission.current,
      });
      if (error?.code === "PT429") {
        setFeedback("You’ve reached the comment limit. Try again in ten minutes.");
        return;
      }
      if (error) throw new Error("Submission failed");
      submission.current = null;
      setBody("");
      setAcknowledged(false);
      setLastChecked("");
      setReceipt({ status: "pending", reason: null, body: null });
      setStatusRefresh(value => value + 1);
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
        <p id="comment-moderation-notice" className="text-sm text-muted-foreground">
          Comments are moderated. Allow about a minute for approved comments to appear.
        </p>
        <textarea id="dish-comment" className="block w-full rounded-md border bg-background p-2"
          aria-describedby="comment-moderation-notice" rows={3} maxLength={500} required disabled={posting} value={body}
          onChange={event => { setBody(event.target.value); submission.current = null; setFeedback(""); }} />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" required checked={acknowledged} disabled={posting}
            onChange={event => setAcknowledged(event.target.checked)} />
          <span>I agree to automated screening. Foodback may send my comment text to OpenAI for moderation and feature my published comment on the dashboard. Other students see it anonymously. Foodback admins can identify me through my account email.</span>
        </label>
        <button type="submit" className={buttonStyle} disabled={posting || !acknowledged || !body.trim()}>
          {posting ? "Submitting…" : "Submit comment"}
        </button>
        <p role="status" className="text-sm">{feedback}</p>
      </form>
      {receipt && <p className="text-sm" role="status">
        {receiptMessage(receipt)}
        {receipt.status === "pending" && receipt.reason !== "legacy" && lastChecked && ` Last checked at ${lastChecked}.`}
      </p>}
      {receiptError && <p className="text-sm" role="status">Couldn’t check your comment status.</p>}
      {(receiptError || (receipt?.status === "pending" && receipt.reason !== "legacy")) &&
        <button type="button" className={buttonStyle} disabled={checkingStatus} aria-busy={checkingStatus}
          onClick={() => setStatusRefresh(value => value + 1)}>
          {checkingStatus ? "Checking…" : receiptError ? "Retry status check" : "Check status"}
        </button>}
      {receipt?.status === "rejected" && receipt.body && !body &&
        <button type="button" className={buttonStyle} onClick={() => {
          setBody(receipt.body ?? ""); setAcknowledged(false); submission.current = null; setFeedback("");
          document.getElementById("dish-comment")?.focus();
        }}>Revise comment</button>}
    </section>
  );
}
