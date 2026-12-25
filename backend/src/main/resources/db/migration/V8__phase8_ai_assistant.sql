-- FitUs Phase 8 AI Fitness Assistant Schema (Forward-only — does not modify V1-V7)
-- Creates: ai_conversations, ai_messages.

CREATE TABLE ai_conversations (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      VARCHAR(120) NOT NULL DEFAULT 'New Conversation',
    deleted_at TIMESTAMPTZ  NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_conversations_user_updated
    ON ai_conversations (user_id, updated_at DESC)
    WHERE deleted_at IS NULL;

CREATE TABLE ai_messages (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id   UUID        NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    role              VARCHAR(20) NOT NULL,
    content           TEXT        NOT NULL,
    provider          VARCHAR(40) NULL,
    model             VARCHAR(80) NULL,
    prompt_tokens     INTEGER     NULL,
    completion_tokens INTEGER     NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_ai_messages_role CHECK (role IN ('USER', 'ASSISTANT', 'SYSTEM')),
    CONSTRAINT chk_ai_messages_tokens CHECK (
        (prompt_tokens IS NULL OR prompt_tokens >= 0)
        AND (completion_tokens IS NULL OR completion_tokens >= 0)
    )
);

CREATE INDEX idx_ai_messages_conv_created ON ai_messages (conversation_id, created_at ASC);
