"""match api spec

Revision ID: 2399c92c78b0
Revises: b6fbcb7f31db
Create Date: 2027-01-02 01:27:55.858425

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2399c92c78b0'
down_revision: Union[str, Sequence[str], None] = 'b6fbcb7f31db'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute("UPDATE users SET user_type = upper(user_type)")
    op.execute("UPDATE profile_access SET status = 'REQUESTED' WHERE status = 'PENDING'")
    op.alter_column("profile_access", "status", server_default="REQUESTED")

def downgrade() -> None:
    """Downgrade schema."""
    op.alter_column("profile_access", "status", server_default="PENDING")
    op.execute("UPDATE profile_access SET status = 'PENDING' WHERE status = 'REQUESTED'")
    op.execute("UPDATE users SET user_type = lower(user_type)")
