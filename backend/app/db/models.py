from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import JSON, ForeignKey, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    type_annotation_map = {dict: JSON().with_variant(JSONB, "postgresql")}


class Player(Base):
    __tablename__ = "player"

    player_id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class GameSession(Base):
    __tablename__ = "game_session"
    __table_args__ = (UniqueConstraint("player_id", "creation_id"),)

    session_id: Mapped[UUID] = mapped_column(primary_key=True)
    player_id: Mapped[UUID] = mapped_column(ForeignKey("player.player_id"), index=True)
    creation_id: Mapped[UUID]
    player_alias: Mapped[str]
    revision: Mapped[int]
    world: Mapped[dict]
    investigation: Mapped[dict]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class Operation(Base):
    __tablename__ = "action_log"

    session_id: Mapped[UUID] = mapped_column(
        ForeignKey("game_session.session_id"), primary_key=True
    )
    request_id: Mapped[UUID] = mapped_column(primary_key=True)
    fingerprint: Mapped[str]
    result: Mapped[dict]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class Checkpoint(Base):
    __tablename__ = "checkpoint"

    checkpoint_id: Mapped[UUID] = mapped_column(primary_key=True)
    session_id: Mapped[UUID] = mapped_column(ForeignKey("game_session.session_id"), index=True)
    details: Mapped[dict]
    world: Mapped[dict]
    investigation: Mapped[dict]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class DialogueTurn(Base):
    __tablename__ = "dialogue_turn"

    session_id: Mapped[UUID] = mapped_column(
        ForeignKey("game_session.session_id"), primary_key=True
    )
    revision: Mapped[int] = mapped_column(primary_key=True)
    npc_id: Mapped[str]
    messages: Mapped[dict]
    selection: Mapped[dict]
    usage: Mapped[dict]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
