-- 1. Bảng người chơi
CREATE TABLE players (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. Bảng trận đấu
CREATE TABLE matches (
    id         UUID        PRIMARY KEY,
    begin_at   TIMESTAMPTZ NOT NULL,
    end_at     TIMESTAMPTZ NULL,
    status     VARCHAR(20) NOT NULL DEFAULT 'running'
               CHECK (status IN ('running', 'finished', 'cancelled')),

    CONSTRAINT chk_match_time CHECK (end_at IS NULL OR end_at >= begin_at)
);

-- 3. Bảng ghi nhận kết quả từng trận (mỗi player / mỗi match 1 bản ghi)
CREATE TABLE match_records (
    match_id   UUID         NOT NULL REFERENCES matches (id) ON DELETE RESTRICT,
    player_id  BIGINT       NOT NULL REFERENCES players (id) ON DELETE CASCADE,
    damage     INTEGER      NOT NULL DEFAULT 0 CHECK (damage >= 0),
    kills      SMALLINT     NOT NULL DEFAULT 0 CHECK (kills >= 0),
    placement  SMALLINT     NOT NULL CHECK (placement >= 1),
    is_winner  BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_match_records PRIMARY KEY (match_id, player_id),
    CONSTRAINT chk_winner_placement CHECK (NOT is_winner OR placement = 1)
);

-- 4. Index phục vụ truy vấn
CREATE INDEX idx_match_records_player_created
    ON match_records (player_id, created_at DESC);

CREATE INDEX idx_match_records_match_id
    ON match_records (match_id);