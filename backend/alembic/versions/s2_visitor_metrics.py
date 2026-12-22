"""Separate anonymous visits from legacy proxy hashes; keep original records."""
import sqlalchemy as sa
from alembic import op

revision = "s2_visitor_metrics"
down_revision = "s1_create_page_views"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("page_views", sa.Column("visitor_hash", sa.String(32), nullable=True))
    op.create_table("metric_windows",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_metric_windows_expires_at", "metric_windows", ["expires_at"])


def downgrade() -> None:
    op.drop_table("metric_windows")
    op.drop_column("page_views", "visitor_hash")
