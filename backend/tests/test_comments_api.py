"""
Unit tests for CommentService.

Strategy
--------
- All DB interaction is mocked via AsyncMock so tests run without a real DB.
- Each test targets a single behaviour — happy path or one specific failure mode.
- Fixtures are kept small; only the fields each test actually cares about are set.

Run:
    pytest tests/test_comment_service.py -v
"""
from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException

from app.models.comment import Comment
from app.models.issue import Issue
from app.models.user import User
from app.schemas.comment import CommentCreate, CommentUpdate
from app.services.comments import CommentService

# ── Fixtures ──────────────────────────────────────────────────────────────────


@pytest.fixture()
def db() -> AsyncMock:
    """Fake AsyncSession — we never hit a real DB."""
    return AsyncMock()


@pytest.fixture()
def svc(db: AsyncMock) -> CommentService:
    return CommentService(db)


@pytest.fixture()
def issue() -> Issue:
    i = MagicMock(spec=Issue)
    i.id = 1
    return i


@pytest.fixture()
def author() -> User:
    u = MagicMock(spec=User)
    u.id = 10
    return u


@pytest.fixture()
def other_user() -> User:
    u = MagicMock(spec=User)
    u.id = 99
    return u


def make_comment(
    *,
    comment_id: int = 1,
    issue_id: int = 1,
    author_id: int = 10,
    parent_id: int | None = None,
    body: str = "Test comment",
) -> Comment:
    c = MagicMock(spec=Comment)
    c.id = comment_id
    c.issue_id = issue_id
    c.author_id = author_id
    c.parent_id = parent_id
    c.body = body
    return c


# ── list_for_issue ────────────────────────────────────────────────────────────


class TestListForIssue:
    async def test_returns_top_level_comments(
        self, svc: CommentService, issue: Issue
    ) -> None:
        comments = [make_comment(comment_id=1), make_comment(comment_id=2)]

        svc.issues.get_by_id = AsyncMock(return_value=issue)
        svc.comments.list_for_issue = AsyncMock(return_value=comments)

        result = await svc.list_for_issue(issue_id=1, offset=0, limit=20)

        assert result == comments
        svc.comments.list_for_issue.assert_awaited_once_with(
            issue_id=1, offset=0, limit=20
        )

    async def test_raises_404_when_issue_missing(self, svc: CommentService) -> None:
        svc.issues.get_by_id = AsyncMock(return_value=None)

        with pytest.raises(HTTPException) as exc:
            await svc.list_for_issue(issue_id=999, offset=0, limit=20)

        assert exc.value.status_code == 404
        assert "Issue not found" in exc.value.detail

    async def test_returns_empty_list_when_no_comments(
        self, svc: CommentService, issue: Issue
    ) -> None:
        svc.issues.get_by_id = AsyncMock(return_value=issue)
        svc.comments.list_for_issue = AsyncMock(return_value=[])

        result = await svc.list_for_issue(issue_id=1, offset=0, limit=20)

        assert result == []

    async def test_passes_offset_and_limit_to_repo(
        self, svc: CommentService, issue: Issue
    ) -> None:
        svc.issues.get_by_id = AsyncMock(return_value=issue)
        svc.comments.list_for_issue = AsyncMock(return_value=[])

        await svc.list_for_issue(issue_id=1, offset=40, limit=10)

        svc.comments.list_for_issue.assert_awaited_once_with(
            issue_id=1, offset=40, limit=10
        )


# ── create_for_issue ──────────────────────────────────────────────────────────


class TestCreateForIssue:
    async def test_creates_top_level_comment(
        self, svc: CommentService, issue: Issue, author: User
    ) -> None:
        data = CommentCreate(body="Hello world", parent_id=None)
        created = make_comment(body="Hello world")

        svc.issues.get_by_id = AsyncMock(return_value=issue)
        svc.comments.create = AsyncMock(return_value=created)

        result = await svc.create_for_issue(
            issue_id=1, data=data, current_user=author
        )

        assert result == created
        svc.comments.create.assert_awaited_once()
        # Verify the Comment passed to repo has correct fields
        passed_comment: Comment = svc.comments.create.call_args.kwargs["comment"]
        assert passed_comment.body == "Hello world"
        assert passed_comment.issue_id == 1
        assert passed_comment.author_id == author.id
        assert passed_comment.parent_id is None

    async def test_creates_nested_reply(
        self, svc: CommentService, issue: Issue, author: User
    ) -> None:
        parent = make_comment(comment_id=5, issue_id=1)
        data = CommentCreate(body="A reply", parent_id=5)
        created = make_comment(comment_id=6, parent_id=5, body="A reply")

        svc.issues.get_by_id = AsyncMock(return_value=issue)
        svc.comments.get_by_id = AsyncMock(return_value=parent)
        svc.comments.create = AsyncMock(return_value=created)

        result = await svc.create_for_issue(
            issue_id=1, data=data, current_user=author
        )

        assert result.parent_id == 5

    async def test_raises_404_when_issue_missing(
        self, svc: CommentService, author: User
    ) -> None:
        svc.issues.get_by_id = AsyncMock(return_value=None)
        data = CommentCreate(body="comment", parent_id=None)

        with pytest.raises(HTTPException) as exc:
            await svc.create_for_issue(issue_id=999, data=data, current_user=author)

        assert exc.value.status_code == 404

    async def test_raises_404_when_parent_comment_missing(
        self, svc: CommentService, issue: Issue, author: User
    ) -> None:
        svc.issues.get_by_id = AsyncMock(return_value=issue)
        svc.comments.get_by_id = AsyncMock(return_value=None)
        data = CommentCreate(body="reply", parent_id=999)

        with pytest.raises(HTTPException) as exc:
            await svc.create_for_issue(issue_id=1, data=data, current_user=author)

        assert exc.value.status_code == 404
        assert "Comment not found" in exc.value.detail

    async def test_raises_422_when_parent_belongs_to_different_issue(
        self, svc: CommentService, issue: Issue, author: User
    ) -> None:
        """Parent comment exists but is on issue 2 — not issue 1."""
        parent_on_other_issue = make_comment(comment_id=5, issue_id=2)
        svc.issues.get_by_id = AsyncMock(return_value=issue)
        svc.comments.get_by_id = AsyncMock(return_value=parent_on_other_issue)
        data = CommentCreate(body="reply", parent_id=5)

        with pytest.raises(HTTPException) as exc:
            await svc.create_for_issue(issue_id=1, data=data, current_user=author)

        assert exc.value.status_code == 422
        assert "Parent comment does not belong to this issue" in exc.value.detail

    async def test_does_not_call_parent_lookup_when_no_parent_id(
        self, svc: CommentService, issue: Issue, author: User
    ) -> None:
        svc.issues.get_by_id = AsyncMock(return_value=issue)
        svc.comments.get_by_id = AsyncMock()
        svc.comments.create = AsyncMock(return_value=make_comment())
        data = CommentCreate(body="top level", parent_id=None)

        await svc.create_for_issue(issue_id=1, data=data, current_user=author)

        svc.comments.get_by_id.assert_not_awaited()


# ── update ────────────────────────────────────────────────────────────────────


class TestUpdateComment:
    async def test_author_can_update_own_comment(
        self, svc: CommentService, author: User
    ) -> None:
        comment = make_comment(author_id=author.id, body="old body")
        updated = make_comment(author_id=author.id, body="new body")
        data = CommentUpdate(body="new body")

        svc.comments.get_by_id = AsyncMock(return_value=comment)
        svc.comments.update = AsyncMock(return_value=updated)

        result = await svc.update(
            comment_id=1, data=data, current_user=author
        )

        assert result.body == "new body"
        svc.comments.update.assert_awaited_once_with(
            comment=comment, body="new body"
        )

    async def test_raises_404_when_comment_missing(
        self, svc: CommentService, author: User
    ) -> None:
        svc.comments.get_by_id = AsyncMock(return_value=None)
        data = CommentUpdate(body="new body")

        with pytest.raises(HTTPException) as exc:
            await svc.update(comment_id=999, data=data, current_user=author)

        assert exc.value.status_code == 404
        assert "Comment not found" in exc.value.detail

    async def test_raises_403_when_non_author_updates(
        self, svc: CommentService, author: User, other_user: User
    ) -> None:
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        data = CommentUpdate(body="hacked body")

        with pytest.raises(HTTPException) as exc:
            await svc.update(comment_id=1, data=data, current_user=other_user)

        assert exc.value.status_code == 403
        assert "author" in exc.value.detail.lower()

    async def test_repo_update_not_called_when_not_author(
        self, svc: CommentService, author: User, other_user: User
    ) -> None:
        """Repo must never be called if the permission check fails."""
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        svc.comments.update = AsyncMock()
        data = CommentUpdate(body="body")

        with pytest.raises(HTTPException):
            await svc.update(comment_id=1, data=data, current_user=other_user)

        svc.comments.update.assert_not_awaited()


# ── delete ────────────────────────────────────────────────────────────────────


class TestDeleteComment:
    async def test_author_can_delete_own_comment(
        self, svc: CommentService, author: User
    ) -> None:
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        svc.comments.delete = AsyncMock()

        await svc.delete(comment_id=1, current_user=author)

        svc.comments.delete.assert_awaited_once_with(comment=comment)

    async def test_raises_404_when_comment_missing(
        self, svc: CommentService, author: User
    ) -> None:
        svc.comments.get_by_id = AsyncMock(return_value=None)

        with pytest.raises(HTTPException) as exc:
            await svc.delete(comment_id=999, current_user=author)

        assert exc.value.status_code == 404

    async def test_raises_403_when_non_author_deletes(
        self, svc: CommentService, author: User, other_user: User
    ) -> None:
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)

        with pytest.raises(HTTPException) as exc:
            await svc.delete(comment_id=1, current_user=other_user)

        assert exc.value.status_code == 403

    async def test_repo_delete_not_called_when_not_author(
        self, svc: CommentService, author: User, other_user: User
    ) -> None:
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        svc.comments.delete = AsyncMock()

        with pytest.raises(HTTPException):
            await svc.delete(comment_id=1, current_user=other_user)

        svc.comments.delete.assert_not_awaited()

    async def test_delete_top_level_also_removes_replies(
        self, svc: CommentService, author: User
    ) -> None:
        """
        Service doesn't handle cascade — DB does it via ondelete=CASCADE.
        This test confirms service only calls repo.delete once (no manual
        reply cleanup expected at service layer).
        """
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        svc.comments.delete = AsyncMock()

        await svc.delete(comment_id=1, current_user=author)

        assert svc.comments.delete.await_count == 1


# ── _assert_author (edge cases) ───────────────────────────────────────────────


class TestAssertAuthor:
    async def test_author_id_none_raises_403(
        self, svc: CommentService, author: User
    ) -> None:
        """
        author_id is nullable (SET NULL on user delete).
        A deleted author means no one can edit — should 403, not 500.
        """
        comment = make_comment(author_id=None)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        data = CommentUpdate(body="body")

        with pytest.raises(HTTPException) as exc:
            await svc.update(comment_id=1, data=data, current_user=author)

        assert exc.value.status_code == 403


# ── project_owner_id permission bypass ────────────────────────────────────────


class TestProjectOwnerPermissions:
    """Tests that passing project_owner_id allows the project owner to modify comments."""

    @pytest.fixture()
    def project_owner(self) -> User:
        u = MagicMock(spec=User)
        u.id = 50
        return u

    async def test_project_owner_can_update_any_comment(
        self, svc: CommentService, author: User, project_owner
    ) -> None:
        """Project owner (not comment author) can update if project_owner_id matches."""
        comment = make_comment(author_id=author.id)
        updated = make_comment(author_id=author.id, body="edited by owner")
        data = CommentUpdate(body="edited by owner")

        svc.comments.get_by_id = AsyncMock(return_value=comment)
        svc.comments.update = AsyncMock(return_value=updated)

        result = await svc.update(
            comment_id=1, data=data, current_user=project_owner, project_owner_id=project_owner.id
        )
        assert result.body == "edited by owner"
        svc.comments.update.assert_awaited_once()

    async def test_project_owner_can_delete_any_comment(
        self, svc: CommentService, author: User, project_owner
    ) -> None:
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        svc.comments.delete = AsyncMock()

        await svc.delete(
            comment_id=1, current_user=project_owner, project_owner_id=project_owner.id
        )
        svc.comments.delete.assert_awaited_once_with(comment=comment)

    async def test_non_owner_non_author_still_forbidden(
        self, svc: CommentService, author: User, other_user: User, project_owner
    ) -> None:
        """other_user is neither author nor project owner → 403."""
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        data = CommentUpdate(body="x")

        with pytest.raises(HTTPException) as exc:
            await svc.update(
                comment_id=1, data=data, current_user=other_user, project_owner_id=project_owner.id
            )
        assert exc.value.status_code == 403

    async def test_project_owner_id_none_falls_back_to_author_check(
        self, svc: CommentService, author: User, other_user: User
    ) -> None:
        """When project_owner_id is None, only the author can modify."""
        comment = make_comment(author_id=author.id)
        svc.comments.get_by_id = AsyncMock(return_value=comment)
        data = CommentUpdate(body="x")

        with pytest.raises(HTTPException) as exc:
            await svc.update(
                comment_id=1, data=data, current_user=other_user, project_owner_id=None
            )
        assert exc.value.status_code == 403
