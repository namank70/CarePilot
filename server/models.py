from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid')


class TaskRequest(StrictModel):
    action: Literal['book', 'reschedule', 'cancel']
    instruction: str = Field(min_length=1, max_length=2000)
    appointmentId: str | None = None
    preferredSlotId: str | None = None

    @model_validator(mode='after')
    def require_target(self):
        if self.action in ('reschedule', 'cancel') and not self.appointmentId:
            raise ValueError('appointmentId is required for rescheduling or cancellation.')
        return self


class ChatRequest(StrictModel):
    message: str = Field(min_length=1, max_length=2000)

