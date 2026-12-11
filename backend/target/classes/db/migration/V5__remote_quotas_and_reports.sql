-- Дополнение «Удалёнка, отчёты, места»: индивидуальные квоты и текстовые отчёты по удалённому дню.

-- Индивидуальная квота удалённых дней. NULL = использовать общее правило из limit_rules.
-- Заданное значение (в том числе 0) имеет приоритет над общим правилом для этого периода.
ALTER TABLE users ADD COLUMN remote_week_limit  INTEGER CHECK (remote_week_limit  IS NULL OR remote_week_limit  BETWEEN 0 AND 7);
ALTER TABLE users ADD COLUMN remote_month_limit INTEGER CHECK (remote_month_limit IS NULL OR remote_month_limit BETWEEN 0 AND 31);

-- Отчёт сотрудника по удалённому дню: один отчёт на сотрудника и дату.
-- links — список http(s)-ссылок, по одной в строке.
CREATE TABLE remote_work_reports (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users (id),
    report_date DATE        NOT NULL,
    report_text TEXT        NOT NULL,
    links       TEXT        NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_remote_report_user_date UNIQUE (user_id, report_date)
);
CREATE INDEX ix_remote_report_date ON remote_work_reports (report_date);
