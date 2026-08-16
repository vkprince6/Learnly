// Moved into @workspace/shared (Milestone 5) so both mobile and the future admin
// web dashboard validate/parse YouTube URLs with the exact same logic. Re-exported
// here so any existing/future `@/lib/youtube` import keeps working unchanged.
export { extractYouTubeVideoId, isValidYouTubeUrl } from '@workspace/shared';
