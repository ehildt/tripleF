/** Width-to-height ratio used by every non-docked video popup. */
export const POPUP_MEDIA_ASPECT_RATIO = 16 / 9;

/**
 * Minimum player *media* box (excluding app chrome) that keeps provider
 * controls usable.
 *
 * YouTube requires at least 200×200px when controls are displayed and
 * recommends 480×270 for 16:9. Vimeo, Wistia, Loom, Dailymotion, and direct
 * video switch to compact responsive chrome at narrower widths. The 16:9
 * popup's 360×202.5px minimum clears YouTube's hard floor without restoring
 * the taller legacy frame.
 */
export const MIN_PLAYER_MEDIA_WIDTH_PX = 360;
export const MIN_PLAYER_MEDIA_HEIGHT_PX =
  MIN_PLAYER_MEDIA_WIDTH_PX / POPUP_MEDIA_ASPECT_RATIO;
