from pydantic import BaseModel, ConfigDict, Field


class TagBase(BaseModel):
    name: str = Field(min_length=1, max_length=50)


class TagCreate(TagBase):
    pass


class TagRead(TagBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    issue_id: int


# ─── Project-level tags ──────────────────────────────────────────────────────

class ProjectTagCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)


class ProjectTagRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    name: str
