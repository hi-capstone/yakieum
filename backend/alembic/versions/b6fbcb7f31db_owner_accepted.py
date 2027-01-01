"""owner accepted

Revision ID: b6fbcb7f31db
Revises: 99f8d9234e92
Create Date: 2027-01-02 00:04:22.118191

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b6fbcb7f31db'
down_revision: Union[str, Sequence[str], None] = '99f8d9234e92'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute("UPDATE profile_access SET status = 'ACCEPTED' WHERE role = 'owner'")


def downgrade() -> None:
    """Downgrade schema."""
    pass
