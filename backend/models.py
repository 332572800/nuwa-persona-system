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
    distill_model: Optional[str] = Field(default=None)


class PersonaCreate(PersonaBase):
    pass


class PersonaUpdate(SQLModel):
    name: Optional[str] = None
    description: Optional[str] = None
    skill_content: Optional[str] = None


class PersonaRead(PersonaBase):
    id: str
    distill_model: Optional[str] = None


# ── System Settings ──────────────────────────────────────────────────

class SystemSetting(SQLModel, table=True):
    __tablename__ = "system_settings"
    key: str = Field(primary_key=True)
    value: str = Field(default="")


DEFAULT_SETTINGS = {
    "distill_base_url": "http://220.250.27.13:54321/v1",
    "distill_api_key": "EMPTY",
    "distill_model": "Qwen3.5-35B-A3B",
    "chat_base_url": "http://220.250.27.13:54321/v1",
    "chat_api_key": "EMPTY",
    "chat_model": "Qwen3.5-35B-A3B",
}


class SystemSettingsRead(BaseModel):
    distill_base_url: str = ""
    distill_api_key: str = ""
    distill_model: str = ""
    chat_base_url: str = ""
    chat_api_key: str = ""
    chat_model: str = ""


class SystemSettingsUpdate(BaseModel):
    distill_base_url: Optional[str] = None
    distill_api_key: Optional[str] = None
    distill_model: Optional[str] = None
    chat_base_url: Optional[str] = None
    chat_api_key: Optional[str] = None
    chat_model: Optional[str] = None


# ── Chat ────────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    persona_id: str
    messages: list[ChatMessage]
