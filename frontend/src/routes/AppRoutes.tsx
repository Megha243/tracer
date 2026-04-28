import { Routes, Route } from "react-router-dom";

import Dashboard from "../pages/Dashboard";
import Login from "../pages/Login";
import Register from "../pages/Register";
import IssueList from "../pages/IssueList";
import IssueDetail from "../pages/IssueDetail";
import CreateIssue from "../pages/CreateIssue";
import EditIssue from "../pages/EditIssue";
import NotFound from "../pages/NotFound";
import Profile from "../pages/Profile";
import { RequireAuth } from "../auth/RequireAuth";

const AppRoutes = () => {
  return (
    <Routes>
      <Route element={<RequireAuth />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/issues" element={<IssueList />} />
        <Route path="/issues/create" element={<CreateIssue />} />
        <Route path="/issues/:id" element={<IssueDetail />} />
        <Route path="/issues/:id/edit" element={<EditIssue />} />
      </Route>

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<RequireAuth />}>
        <Route path="/profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default AppRoutes;
