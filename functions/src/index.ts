export { createCourse } from './courses/createCourse';
export { updateCourse } from './courses/updateCourse';
export { setCoursePublished } from './courses/setCoursePublished';
export { archiveCourse } from './courses/archiveCourse';
export { deleteCourse } from './courses/deleteCourse';
export { adminListCourses } from './courses/adminListCourses';
export { adminGetCourse } from './courses/adminGetCourse';

export { createSession } from './sessions/createSession';
export { updateSession } from './sessions/updateSession';
export { setSessionPublished } from './sessions/setSessionPublished';
export { deleteSession } from './sessions/deleteSession';
export { reorderSessions } from './sessions/reorderSessions';
export { adminListSessions } from './sessions/adminListSessions';

export { grantAdminClaim } from './admin/grantAdminClaim';
export { revokeAdminClaim } from './admin/revokeAdminClaim';

// functions/src/students/ is intentionally reserved and empty — Milestone 9
// (admin creates students, bulk Excel upload, temporary passwords, activate/
// deactivate, reset password) will add createStudent/bulkImportStudents here.
