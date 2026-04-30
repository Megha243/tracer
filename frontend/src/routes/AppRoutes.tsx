import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

import { RequireAuth } from "../auth/RequireAuth";

// Lazy-loaded pages — each becomes its own chunk
const Login = lazy(() => import("../pages/Login"));
const Register = lazy(() => import("../pages/Register"));
const ForgotPassword = lazy(() => import("../pages/ForgotPassword"));
const ResetPassword = lazy(() => import("../pages/ResetPassword"));
const VerifyEmail = lazy(() => import("../pages/VerifyEmail"));
const Dashboard = lazy(() => import("../pages/Dashboard"));
const Profile = lazy(() => import("../pages/Profile"));
const Projects = lazy(() => import("../pages/Projects"));
const CreateProject = lazy(() => import("../pages/CreateProject"));
const ProjectDetail = lazy(() => import("../pages/ProjectDetail"));
const AcceptInvitation = lazy(() => import("../pages/AcceptInvitation"));
const IssueList = lazy(() => import("../pages/IssueList"));
const IssueDetail = lazy(() => import("../pages/IssueDetail"));
const CreateIssue = lazy(() => import("../pages/CreateIssue"));
const EditIssue = lazy(() => import("../pages/EditIssue"));
const NotFound = lazy(() => import("../pages/NotFound"));

const PageSpinner = () => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", minHeight: 200 }}>
    <span className="auth__spinner" style={{ width: 24, height: 24, borderWidth: 2, borderColor: "var(--c-border-strong)", borderTopColor: "var(--c-primary)" }} />
  </div>
);

const AppRoutes = () => {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />

        <Route element={<RequireAuth />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/new" element={<CreateProject />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/invitations/accept" element={<AcceptInvitation />} />
          <Route path="/issues" element={<IssueList />} />
          <Route path="/issues/create" element={<CreateIssue />} />
          <Route path="/issues/:id" element={<IssueDetail />} />
          <Route path="/issues/:id/edit" element={<EditIssue />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
