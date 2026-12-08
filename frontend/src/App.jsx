import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/auth/AuthProvider";
import { ChatProvider } from "@/chat/ChatProvider";
import { TransitionProvider } from "@/transition/TransitionProvider";
import { RequireAuth } from "@/auth/RequireAuth";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { ConnectionNotice } from "@/components/ConnectionNotice";
import { AccountPage } from "@/pages/AccountPage";
import { AuthCallbackPage } from "@/pages/AuthCallbackPage";
import { CharacterPage } from "@/pages/CharacterPage";
import { CreateAccountPage } from "@/pages/CreateAccountPage";
import { LoginPage } from "@/pages/LoginPage";
import { MobileInstallPage } from "@/pages/MobileInstallPage";
import { OnboardingPage } from "@/pages/OnboardingPage";
import { StartPage } from "@/pages/StartPage";
import { StudentApplicationsPage } from "@/pages/StudentApplicationsPage";
import { StudentDashboard } from "@/pages/StudentDashboard";
import { ResumeViewPage } from "@/pages/ResumeViewPage";
import { StudentResumePage } from "@/pages/StudentResumePage";
import { AdvisorStudentsRoute } from "@/routes/AdvisorStudentsRoute";
import { AdvisorTodayRoute } from "@/routes/AdvisorTodayRoute";
import { MessagesRoute } from "@/routes/MessagesRoute";
import { StudentCoursesRoute } from "@/routes/StudentCoursesRoute";

/** Sends a signed-in user to their own side, and everyone else to the welcome. */
function LandingRedirect() {
  const { session } = useAuth();
  if (!session) return <Navigate to="/start" replace />;
  const role = sessionRole(session);
  if (role === "ADVISOR") return <Navigate to="/advisor" replace />;
  if (role === "ALUMNI") return <Navigate to="/messages" replace />;
  return <Navigate to={session.onboarded ? "/student" : "/onboarding"} replace />;
}

/** /account: an alum's Me page; a student or advisor opens the account panel at home. */
function AccountRoute() {
  const { session } = useAuth();
  const role = sessionRole(session);
  if (role === "ADVISOR") return <Navigate to="/advisor?panel=account" replace />;
  if (role === "STUDENT") return <Navigate to="/student?panel=account" replace />;
  return <AccountPage />;
}

/** /profiles: each role's new home for the academic profiles. */
function ProfilesRedirect() {
  const { session } = useAuth();
  const role = sessionRole(session);
  if (role === "ADVISOR") return <Navigate to="/advisor/students?tab=profiles" replace />;
  if (role === "ALUMNI") return <Navigate to="/messages" replace />;
  return <Navigate to="/student?panel=academic" replace />;
}

function App() {
  return (
    <AuthProvider>
      <ChatProvider>
      <TransitionProvider>
        <ConnectionNotice />
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingRedirect />} />
          <Route path="/start" element={<StartPage />} />
          <Route path="/sign-in" element={<LoginPage />} />
          <Route path="/create-account" element={<CreateAccountPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          {/* the page the welcome's QR code opens: public, signed in or not (SCRUM-235) */}
          <Route path="/mobile" element={<MobileInstallPage />} />

          <Route element={<RequireAuth />}>
            <Route path="/character" element={<CharacterPage />} />
            <Route path="/profiles" element={<ProfilesRedirect />} />
            <Route path="/account" element={<AccountRoute />} />
            <Route path="/messages" element={<MessagesRoute />} />
            <Route path="/messages/alumni" element={<MessagesRoute />} />
            <Route path="/messages/advisors" element={<MessagesRoute />} />
            <Route path="/messages/students" element={<MessagesRoute />} />
            <Route path="/messages/:conversationId" element={<MessagesRoute />} />
            <Route path="/resumes/:studentId" element={<ResumeViewPage />} />
          </Route>

          <Route element={<RequireAuth role="STUDENT" />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/student" element={<StudentDashboard />} />
            <Route path="/student/courses" element={<StudentCoursesRoute />} />
            <Route path="/student/applications" element={<StudentApplicationsPage />} />
            <Route path="/student/resume" element={<StudentResumePage />} />
            <Route path="/student/schedule" element={<Navigate to="/student/courses?tab=schedule" replace />} />
            <Route path="/student/alumni" element={<Navigate to="/messages/alumni" replace />} />
            <Route path="/student/appointments" element={<Navigate to="/student#sessions" replace />} />
            <Route path="/student/fingerprint" element={<Navigate to="/student?panel=record" replace />} />
          </Route>

          <Route element={<RequireAuth role="ADVISOR" />}>
            <Route path="/advisor" element={<AdvisorTodayRoute />} />
            <Route path="/advisor/students" element={<AdvisorStudentsRoute />} />
            <Route path="/advisor/appointments" element={<Navigate to="/advisor?view=sessions" replace />} />
            <Route path="/advisor/performance" element={<Navigate to="/advisor?view=sessions" replace />} />
            <Route path="/advisor/logs" element={<Navigate to="/advisor?view=activity" replace />} />
            <Route path="/advisor/trends" element={<Navigate to="/advisor/students?tab=insights" replace />} />
            <Route path="/advisor/outcomes" element={<Navigate to="/advisor/students?tab=insights&view=outcomes" replace />} />
            <Route path="/advisor/reports" element={<Navigate to="/advisor/students?tab=roster" replace />} />
            <Route path="/advisor/alumni" element={<Navigate to="/messages/alumni" replace />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </BrowserRouter>
      </TransitionProvider>
      </ChatProvider>
    </AuthProvider>
  );
}

export default App;
