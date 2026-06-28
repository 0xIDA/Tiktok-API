// Field definitions and normalization: maps raw TikTok userInfo to the output schema.
// Centralizes the mapping so it's easy to update when TikTok changes their JSON shape.

/**
 * Normalize a raw TikTok userInfo object into the public API schema.
 * @param {{ user: object, stats: object } | null} userInfo
 * @returns {object|null} normalized profile, or null if userInfo is absent
 */
export function normalizeUser(userInfo) {
  if (!userInfo || !userInfo.user) return null;

  const { user, stats } = userInfo;

  const profilePictureUrl =
    user.avatarLarger || user.avatarMedium || user.avatarThumb || null;

  // createTime is a unix timestamp in seconds (string or number).
  // Caveat: this field is inconsistent via public scraping and may be 0 or absent.
  let createdAt = null;
  const rawCreate = user.createTime;
  if (rawCreate !== undefined && rawCreate !== null && Number(rawCreate) > 0) {
    createdAt = new Date(Number(rawCreate) * 1000).toISOString();
  }

  // lastModifiedAt is not exposed in the public profile JSON.
  // Wired but always null — see README for the honest caveat.
  const lastModifiedAt = null;

  return {
    username: user.uniqueId ?? null,
    displayName: user.nickname ?? null,
    profilePictureUrl,
    createdAt,
    lastModifiedAt,
    secUid: user.secUid ?? null,
    followingCount: stats?.followingCount ?? null,
    followerCount: stats?.followerCount ?? null,
    isVerified: Boolean(user.verified),
    isPrivate: Boolean(user.privateAccount),
    bio: user.signature ?? null,
    signature: user.signature ?? null,
  };
}
