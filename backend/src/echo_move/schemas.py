\

from __future__ import annotations

from pydantic import BaseModel, Field

class FrameMessage(BaseModel):
\

    image: str = ""
    timestamp: float | None = Field(default=None)
