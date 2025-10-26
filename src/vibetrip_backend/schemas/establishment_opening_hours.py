from datetime import time
from pydantic import BaseModel, field_validator


class OpeningHoursBase(BaseModel):
    monday_open_hour: time | None = None
    monday_close_hour: time | None = None
    tuesday_open_hour: time | None = None
    tuesday_close_hour: time | None = None
    wednesday_open_hour: time | None = None
    wednesday_close_hour: time | None = None
    thursday_open_hour: time | None = None
    thursday_close_hour: time | None = None
    friday_open_hour: time | None = None
    friday_close_hour: time | None = None
    saturday_open_hour: time | None = None
    saturday_close_hour: time | None = None
    sunday_open_hour: time | None = None
    sunday_close_hour: time | None = None

    @field_validator(
        'monday_close_hour',
        'tuesday_close_hour',
        'wednesday_close_hour',
        'thursday_close_hour',
        'friday_close_hour',
        'saturday_close_hour',
        'sunday_close_hour',
        mode='after'
    )
    @classmethod
    def validate_close_hour_after_open_hour(cls, v, info):
        if v is None:
            return v
        
        field_name = info.field_name
        day = field_name.replace('_close_hour', '')
        open_hour_field = f'{day}_open_hour'
        
        open_hour = info.data.get(open_hour_field)
        
        if open_hour is not None and v <= open_hour:
            raise ValueError(f'Close hour must be after open hour for {day}')
        
        return v


class OpeningHoursCreate(OpeningHoursBase):
    establishment_id: int


class OpeningHoursUpdate(OpeningHoursBase):
    pass


class OpeningHoursOut(OpeningHoursBase):
    establishment_id: int

    class Config:
        from_attributes = True
