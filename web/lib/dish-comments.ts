import type { SupabaseClient } from "@supabase/supabase-js";

type DishComment = { comment_id: string; body: string; posted_at: string };
export type CommentPage = { comments: DishComment[]; hasMore: boolean };

export async function getDishComments(client: SupabaseClient, offeringId: string, beforeId?: string): Promise<CommentPage> {
  const { data, error } = await client.rpc("read_offering_comments", {
    p_offering_id: offeringId, p_before_id: beforeId ?? null,
  }).returns<DishComment[]>();
  if (error || !Array.isArray(data)) throw new Error("Comments unavailable");
  return { comments: data.slice(0, 20), hasMore: data.length > 20 };
}
