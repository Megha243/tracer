import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  listProjects,
  getProject,
  listProjectIssues,
  createProjectIssue,
  updateProjectIssue,
  deleteProjectIssue,
  createProject,
  updateProject,
  deleteProject,
  pinProject,
  unpinProject,
  listProjectTags,
  createProjectTag,
  deleteProjectTag,
} from "../api/projects";
import type { Project, ProjectCreateRequest, ProjectUpdateRequest, ProjectTag } from "../types/project";
import type { Issue, IssueCreateRequest, IssueUpdateRequest } from "../types/api";
import { queryKeys } from "./queryClient";

// ─── Queries ─────────────────────────────────────────────────────────────────

export function useProjects() {
  return useQuery<Project[]>({
    queryKey: queryKeys.projects.all,
    queryFn: listProjects,
  });
}

export function useProject(id: number | null) {
  return useQuery<Project>({
    queryKey: queryKeys.projects.detail(id!),
    queryFn: () => getProject(id!),
    enabled: id != null,
  });
}

export function useProjectIssues(projectId: number | null) {
  return useQuery<Issue[]>({
    queryKey: queryKeys.projects.issues(projectId!),
    queryFn: () => listProjectIssues(projectId!),
    enabled: projectId != null,
  });
}

// ─── Mutations ───────────────────────────────────────────────────────────────

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ProjectCreateRequest) => createProject(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.projects.all }); },
  });
}

export function useUpdateProject(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ProjectUpdateRequest) => {
      if (projectId == null) return Promise.reject(new Error("No project ID"));
      return updateProject(projectId, data);
    },
    onSuccess: () => {
      if (projectId == null) return;
      qc.invalidateQueries({ queryKey: queryKeys.projects.detail(projectId) });
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

export function useDeleteProject(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (projectId == null) return Promise.reject(new Error("No project ID"));
      return deleteProject(projectId);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.projects.all }); },
  });
}

export function useTogglePin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, pinned }: { projectId: number; pinned: boolean }) =>
      pinned ? unpinProject(projectId) : pinProject(projectId),
    onMutate: async ({ projectId, pinned }) => {
      const key = queryKeys.projects.all;
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Project[]>(key);
      if (previous) {
        qc.setQueryData<Project[]>(key, previous.map((p) =>
          p.id === projectId ? { ...p, is_pinned: !pinned } : p
        ));
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(queryKeys.projects.all, context.previous);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.all });
    },
  });
}

// ─── Issue mutations (project-scoped) ────────────────────────────────────────

export function useCreateProjectIssue(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: IssueCreateRequest) => createProjectIssue(projectId!, data),
    onSuccess: () => {
      if (projectId != null) qc.invalidateQueries({ queryKey: queryKeys.projects.issues(projectId) });
    },
  });
}

export function useUpdateProjectIssue(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ issueId, data }: { issueId: number; data: IssueUpdateRequest }) =>
      updateProjectIssue(projectId!, issueId, data),
    onSuccess: () => {
      if (projectId != null) qc.invalidateQueries({ queryKey: queryKeys.projects.issues(projectId) });
    },
  });
}

export function useUpdateProjectIssueOptimistic(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ issueId, data }: { issueId: number; data: IssueUpdateRequest }) =>
      updateProjectIssue(projectId!, issueId, data),
    onMutate: async ({ issueId, data }) => {
      if (projectId == null) return;
      const key = queryKeys.projects.issues(projectId);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Issue[]>(key);
      if (previous) {
        qc.setQueryData<Issue[]>(key, previous.map((i) => {
          if (i.id !== issueId) return i;
          const { tags: tagNames, ...rest } = data;
          const merged = { ...i, ...rest } as Issue;
          if (tagNames !== undefined) {
            merged.tags = tagNames.map((name, idx) => ({ id: -(idx + 1), name, issue_id: issueId }));
          }
          return merged;
        }));
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (projectId != null && context?.previous) {
        qc.setQueryData(queryKeys.projects.issues(projectId), context.previous);
      }
    },
    onSettled: () => {
      if (projectId != null) qc.invalidateQueries({ queryKey: queryKeys.projects.issues(projectId) });
    },
  });
}

export function useDeleteProjectIssue(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (issueId: number) => deleteProjectIssue(projectId!, issueId),
    onMutate: async (issueId) => {
      if (projectId == null) return;
      const key = queryKeys.projects.issues(projectId);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Issue[]>(key);
      if (previous) {
        qc.setQueryData<Issue[]>(key, previous.filter((i) => i.id !== issueId));
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (projectId != null && context?.previous) {
        qc.setQueryData(queryKeys.projects.issues(projectId), context.previous);
      }
    },
    onSettled: () => {
      if (projectId != null) qc.invalidateQueries({ queryKey: queryKeys.projects.issues(projectId) });
    },
  });
}

// ─── Project Tags ────────────────────────────────────────────────────────────

export function useProjectTags(projectId: number | null) {
  return useQuery<ProjectTag[]>({
    queryKey: ["projects", projectId, "tags"],
    queryFn: () => listProjectTags(projectId!),
    enabled: projectId != null,
  });
}

export function useCreateProjectTag(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => createProjectTag(projectId!, name),
    onSuccess: () => {
      if (projectId != null) qc.invalidateQueries({ queryKey: ["projects", projectId, "tags"] });
    },
  });
}

export function useDeleteProjectTag(projectId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tagId: number) => deleteProjectTag(projectId!, tagId),
    onSuccess: () => {
      if (projectId != null) qc.invalidateQueries({ queryKey: ["projects", projectId, "tags"] });
    },
  });
}
