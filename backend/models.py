import uuid
from typing import Optional
from pydantic import BaseModel
from sqlmodel import SQLModel, Field


class PersonaBase(SQLModel):
    name: str = Field(index=True)
    description: str = ""
    skill_content: Optional[str] = Field(default=None)


class Persona(PersonaBase, table=True):
    __tablename__ = "personas"
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)


class PersonaCreate(PersonaBase):
    pass


class PersonaUpdate(SQLModel):
    name: Optional[str] = None
    description: Optional[str] = None
    skill_content: Optional[str] = None


class PersonaRead(PersonaBase):
    id: str


# ── Chat ────────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    persona_id: str
    messages: list[ChatMessage]
