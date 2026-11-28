import "server-only";
import { AVATAR_BUCKET } from "@/lib/avatars";
import { createAdminClient } from "@/lib/supabase/admin";

export type DeletionResult = {
  success: boolean;
  userId: string;
  clearedStorageFiles: number;
  error?: string;
};

/**
 * Permanently deletes all personal user data:
 *  1. Storage objects in resumes and avatars buckets
 *  2. Saved opportunities, user matches, notifications, AI insights, chat messages
 *  3. Profiles table record
 *  4. Supabase auth.users record
 */
export async function deleteUserAccount(userId: string): Promise<DeletionResult> {
  const admin = createAdminClient();
  let clearedStorageFiles = 0;

  // 1. Remove files from avatars bucket
  try {
    const { data: avatarFiles } = await admin.storage.from(AVATAR_BUCKET).list(userId, { limit: 100 });
    if (avatarFiles && avatarFiles.length > 0) {
      const paths = avatarFiles.map((f) => `${userId}/${f.name}`);
      const { data: removed } = await admin.storage.from(AVATAR_BUCKET).remove(paths);
      clearedStorageFiles += removed?.length ?? 0;
    }
  } catch (err) {
    console.warn(`[account-delete] Error cleaning avatars for ${userId}:`, err);
  }

  // 2. Remove files from resumes bucket
  try {
    const { data: resumeFiles } = await admin.storage.from("resumes").list(userId, { limit: 100 });
    if (resumeFiles && resumeFiles.length > 0) {
      const paths = resumeFiles.map((f) => `${userId}/${f.name}`);
      const { data: removed } = await admin.storage.from("resumes").remove(paths);
      clearedStorageFiles += removed?.length ?? 0;
    }
  } catch (err) {
    console.warn(`[account-delete] Error cleaning resumes for ${userId}:`, err);
  }

  // 3. Delete database rows across tables (cascade will also handle them, but explicit cleanup guarantees execution)
  try {
    await admin.from("saved_opportunities").delete().eq("user_id", userId);
    await admin.from("user_matches").delete().eq("user_id", userId);
    await admin.from("notifications").delete().eq("user_id", userId);
    await admin.from("ai_insights").delete().eq("user_id", userId);
    try {
      await admin.from("chat_messages").delete().eq("user_id", userId);
    } catch {
      // Table may or may not exist depending on active migrations
    }
    await admin.from("profiles").delete().eq("id", userId);
  } catch (err) {
    console.error(`[account-delete] Database cleanup error for ${userId}:`, err);
    return {
      success: false,
      userId,
      clearedStorageFiles,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  // 4. Delete user from auth.users
  try {
    const { error: authError } = await admin.auth.admin.deleteUser(userId);
    if (authError) {
      console.error(`[account-delete] Auth deletion error for ${userId}:`, authError);
      return {
        success: false,
        userId,
        clearedStorageFiles,
        error: authError.message,
      };
    }
  } catch (err) {
    console.error(`[account-delete] Unexpected auth deletion failure for ${userId}:`, err);
    return {
      success: false,
      userId,
      clearedStorageFiles,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  return {
    success: true,
    userId,
    clearedStorageFiles,
  };
}
