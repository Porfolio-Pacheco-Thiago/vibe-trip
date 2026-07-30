from pydantic import BaseModel, ConfigDict


class AdminCreate(BaseModel):
    """Schema for creating a new admin (no password security rules)."""
    username: str
    password: str


class AdminOut(BaseModel):
    """Schema for admin response."""
    id: int
    username: str

    model_config = ConfigDict(from_attributes=True)


class AdminWithRoleOut(AdminOut):
    """Schema for admin response with role."""
    role: str
