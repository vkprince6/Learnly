export type { Course, Session } from './types';
export {
  adminListStudents,
  adminGetStudent,
  updateStudentProfile,
  setStudentActive,
  createStudentProfileDoc,
  type StudentProfile,
  type NewStudentProfileInput,
} from './adminUsers';
export {
  createStudentAuthAccount,
  createStudentAuthAccountWithResetEmail,
} from './adminAccountCreation';
export {
  parseStudentWorkbook,
  validateStudentRows,
  buildStudentTemplateBytes,
  isReasonablePhone,
  MAX_IMPORT_ROWS,
  type RawStudentRow,
  type ValidatedStudentRow,
  type StudentRowStatus,
  type ParseResult,
} from './excelImport';
export { extractYouTubeVideoId, isValidYouTubeUrl } from './youtube';
export { getCourseAccent } from './courseAccent';
export { normalizeCourseImageUrl } from './driveUrl';
export { isSafeResourceUrl } from './resourceUrl';
export { tokens } from './tokens';
export { getPublishedCourses, getCourse, getPublishedSessions, getSession } from './courseQueries';
export {
  createCourse,
  updateCourse,
  setCoursePublished,
  archiveCourse,
  deleteCourse,
  adminListCourses,
  adminGetCourse,
  adminListSessions,
  createSession,
  updateSession,
  setSessionPublished,
  deleteSession,
  reorderSessions,
  grantAdminClaim,
  revokeAdminClaim,
  type NewCourseInput,
  type NewSessionInput,
} from './courseAdmin';
export {
  mapAuthError,
  loadUserProfile,
  isValidEmailFormat,
  requestPasswordReset,
  type LearnlyUser,
  type AuthResult,
  type PasswordResetResult,
} from './authTypes';
export { logAuthDiagnostic, type AuthDiagnosticStage } from './authDiagnostics';
export { courseKeys, progressKeys, studentKeys } from './queryKeys';
export {
  getCourseProgress,
  getAllProgress,
  markSessionComplete,
  setLastSession,
  computeProgressPercent,
  type CourseProgress,
} from './progressQueries';
