import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { ChangePasswordPage } from '../pages/ChangePasswordPage';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';
import { AddBookPage } from '../pages/books/AddBookPage';
import { BookDetailsPage } from '../pages/books/BookDetailsPage';
import { BookListPage } from '../pages/books/BookListPage';
import { EditBookPage } from '../pages/books/EditBookPage';
import { FineManagementPage } from '../pages/fines/FineManagementPage';
import { IssueBookPage } from '../pages/issues/IssueBookPage';
import { IssuedBooksPage } from '../pages/issues/IssuedBooksPage';
import { ReturnBookPage } from '../pages/issues/ReturnBookPage';
import { AddMemberPage } from '../pages/members/AddMemberPage';
import { EditMemberPage } from '../pages/members/EditMemberPage';
import { MemberDetailsPage } from '../pages/members/MemberDetailsPage';
import { MemberListPage } from '../pages/members/MemberListPage';
import { MastersPage } from '../pages/masters/MastersPage';
import { ReportsPage } from '../pages/reports/ReportsPage';

/**
 * Wrapper that re-keys BookListPage whenever the URL ?search= parameter changes
 * so searches submitted from the top Navbar refresh results even when already on /books.
 */
function BookListRoute() {
  const [searchParams] = useSearchParams();
  return <BookListPage key={searchParams.get('search') || 'all'} />;
}

/**
 * Central application router protecting all management routes behind ProtectedRoute.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/books"
        element={
          <ProtectedRoute>
            <BookListRoute />
          </ProtectedRoute>
        }
      />
      <Route
        path="/books/new"
        element={
          <ProtectedRoute>
            <AddBookPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/books/:bookId"
        element={
          <ProtectedRoute>
            <BookDetailsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/books/:bookId/edit"
        element={
          <ProtectedRoute>
            <EditBookPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/members"
        element={
          <ProtectedRoute>
            <MemberListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/members/new"
        element={
          <ProtectedRoute>
            <AddMemberPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/members/:memberId"
        element={
          <ProtectedRoute>
            <MemberDetailsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/members/:memberId/edit"
        element={
          <ProtectedRoute>
            <EditMemberPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/issues"
        element={
          <ProtectedRoute>
            <IssuedBooksPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/issues/new"
        element={
          <ProtectedRoute>
            <IssueBookPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/returns"
        element={
          <ProtectedRoute>
            <ReturnBookPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/fines"
        element={
          <ProtectedRoute>
            <FineManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute>
            <ReportsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/masters"
        element={<Navigate to="/masters/departments" replace />}
      />
      <Route
        path="/masters/departments"
        element={
          <ProtectedRoute>
            <MastersPage section="departments" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/masters/designations"
        element={
          <ProtectedRoute>
            <MastersPage section="designations" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/masters/categories"
        element={
          <ProtectedRoute>
            <MastersPage section="categories" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings/change-password"
        element={
          <ProtectedRoute>
            <ChangePasswordPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
