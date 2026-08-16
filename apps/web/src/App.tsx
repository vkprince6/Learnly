import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthGate } from '@/components/AuthGate';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { StudentLayout } from '@/components/layout/StudentLayout';
import { Spinner } from '@/components/ui/Spinner';
import { LoginPage } from '@/routes/LoginPage';
import { ChangePasswordPage } from '@/routes/ChangePasswordPage';
import { DashboardPage } from '@/routes/DashboardPage';
import { CoursesListPage } from '@/routes/CoursesListPage';
import { CourseCreatePage } from '@/routes/CourseCreatePage';
import { CourseEditPage } from '@/routes/CourseEditPage';
import { SessionFormPage } from '@/routes/SessionFormPage';
import { StudentsListPage } from '@/routes/StudentsListPage';
import { StudentDetailPage } from '@/routes/StudentDetailPage';
import { StudentCreatePage } from '@/routes/StudentCreatePage';
import { PlaceholderPage } from '@/routes/PlaceholderPage';
import { NotFoundPage } from '@/routes/NotFoundPage';
import { StudentHomePage } from '@/routes/student/StudentHomePage';
import { StudentCoursesPage } from '@/routes/student/StudentCoursesPage';
import { StudentCourseDetailPage } from '@/routes/student/StudentCourseDetailPage';
import { StudentSessionPage } from '@/routes/student/StudentSessionPage';
import { StudentProgressPage } from '@/routes/student/StudentProgressPage';
import { StudentProfilePage } from '@/routes/student/StudentProfilePage';

// Milestone 11 (P2-04) — StudentImportPage is the only page anywhere that
// touches @workspace/shared's Excel-parsing functions, which pull in the
// (large) xlsx library. Lazy-loading just this one route keeps xlsx out of
// every other page's initial bundle — Admin Dashboard, Courses, the Student
// list itself, and all of Student Web never pay for it — while changing
// nothing about how the import flow behaves once actually visited.
const StudentImportPage = lazy(() =>
  import('@/routes/StudentImportPage').then((m) => ({ default: m.StudentImportPage })),
);

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      {/* Milestone 9 — reached only via AuthGate's own redirect when
          mustChangePassword is true; not nested inside either AuthGate below
          (that would immediately redirect right back here) — it has its own
          minimal "must be signed in" guard, see ChangePasswordPage.tsx. */}
      <Route path="/change-password" element={<ChangePasswordPage />} />

      {/* AuthGate enforces the `admin` custom claim — see components/AuthGate.tsx. */}
      <Route element={<AuthGate allow="admin" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/dashboard" element={<DashboardPage />} />
          <Route path="/admin/courses" element={<CoursesListPage />} />
          <Route path="/admin/courses/new" element={<CourseCreatePage />} />
          <Route path="/admin/courses/:courseId" element={<CourseEditPage />} />
          <Route path="/admin/courses/:courseId/sessions/new" element={<SessionFormPage />} />
          <Route path="/admin/courses/:courseId/sessions/:sessionId" element={<SessionFormPage />} />
          {/* Milestone 9 — replaces the placeholder. react-router v6 ranks
              static segments (/new, /import) over the dynamic /:uid
              automatically, regardless of declaration order, so "new"/
              "import" are never mistaken for a uid. */}
          <Route path="/admin/students" element={<StudentsListPage />} />
          <Route path="/admin/students/new" element={<StudentCreatePage />} />
          <Route
            path="/admin/students/import"
            element={
              <Suspense fallback={<Spinner />}>
                <StudentImportPage />
              </Suspense>
            }
          />
          <Route path="/admin/students/:uid" element={<StudentDetailPage />} />
          <Route
            path="/admin/progress"
            element={<PlaceholderPage title="Progress" description="Cross-student progress reporting arrives in a later milestone." />}
          />
          <Route
            path="/admin/settings"
            element={<PlaceholderPage title="Settings" description="Admin settings arrive in a later milestone." />}
          />
        </Route>
      </Route>

      {/* Milestone 7 — Student Web. allow="any-active" admits any authenticated,
          active account (student OR admin — see AuthGate.tsx's own comment). */}
      <Route element={<AuthGate allow="any-active" />}>
        <Route element={<StudentLayout />}>
          <Route path="/learn" element={<StudentHomePage />} />
          <Route path="/learn/courses" element={<StudentCoursesPage />} />
          <Route path="/learn/courses/:courseId" element={<StudentCourseDetailPage />} />
          <Route path="/learn/courses/:courseId/sessions/:sessionId" element={<StudentSessionPage />} />
          <Route path="/learn/progress" element={<StudentProgressPage />} />
          <Route path="/learn/profile" element={<StudentProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
