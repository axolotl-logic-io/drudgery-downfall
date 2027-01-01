CREATE TABLE public.account_timers (
    user_id uuid NOT NULL,
    revision integer NOT NULL,
    history jsonb NOT NULL
);

CREATE TABLE public.accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    account_id text NOT NULL,
    provider_id text NOT NULL,
    user_id uuid NOT NULL,
    access_token text,
    refresh_token text,
    id_token text,
    access_token_expires_at timestamp with time zone,
    refresh_token_expires_at timestamp with time zone,
    scope text,
    password text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.action_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    at timestamp with time zone DEFAULT now() NOT NULL,
    last_at timestamp with time zone DEFAULT now() NOT NULL,
    user_id uuid NOT NULL,
    goal_id uuid,
    passage_id uuid,
    source text NOT NULL,
    action text NOT NULL,
    outcome text NOT NULL,
    reason text,
    count integer DEFAULT 1 NOT NULL,
    duration_ms integer,
    release text,
    combine_key text,
    fight_id uuid,
    monster text,
    monster_health double precision,
    player_health double precision,
    fight_state text,
    fight_ended_at timestamp with time zone
);

CREATE TABLE public.device_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    device_code text NOT NULL,
    user_code text NOT NULL,
    user_id uuid,
    expires_at timestamp with time zone NOT NULL,
    status text NOT NULL,
    last_polled_at timestamp with time zone,
    polling_interval integer,
    client_id text,
    scope text,
    resources text[],
    oauth_client_id text
);

CREATE TABLE public.error_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    group_id uuid NOT NULL,
    at timestamp with time zone DEFAULT now() NOT NULL,
    user_id uuid,
    goal_id uuid,
    page_load_id uuid,
    route text,
    digest text,
    release text,
    browser text,
    device text,
    count integer DEFAULT 1 NOT NULL,
    stack text,
    details jsonb,
    breadcrumbs jsonb
);

CREATE TABLE public.error_groups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    fingerprint text NOT NULL,
    source text NOT NULL,
    name text NOT NULL,
    operation text,
    message text NOT NULL,
    first_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.essay_citations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    node_id uuid NOT NULL,
    reference_id uuid,
    reference_href text,
    work_key text NOT NULL,
    works_cited jsonb NOT NULL,
    default_text text NOT NULL,
    own_text text,
    CONSTRAINT essay_citations_own_text_valid CHECK (((own_text IS NULL) OR ((own_text = btrim(own_text)) AND ((char_length(own_text) >= 1) AND (char_length(own_text) <= 80)) AND (own_text !~ U&'[\000A\000D\2028\2029]'::text))))
);

CREATE TABLE public.essay_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    essay_id uuid NOT NULL,
    text text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT essay_notes_text_valid CHECK (((char_length(text) >= 1) AND (char_length(text) <= 4000)))
);

CREATE TABLE public.essay_outline_nodes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    essay_id uuid NOT NULL,
    parent_id uuid,
    "position" integer NOT NULL,
    kind text NOT NULL,
    name text,
    content text,
    version integer DEFAULT 0 NOT NULL,
    saved_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    removal uuid,
    CONSTRAINT essay_outline_content_valid CHECK ((((kind = 'topic'::text) AND (name IS NOT NULL) AND (name = btrim(name)) AND ((char_length(name) >= 1) AND (char_length(name) <= 80)) AND (name !~ U&'[\000A\000D\2028\2029]'::text) AND (content IS NULL)) OR ((kind = 'paragraph'::text) AND (name IS NULL) AND (content IS NOT NULL) AND ((char_length(content) >= 1) AND (char_length(content) <= 10000))))),
    CONSTRAINT essay_outline_position_valid CHECK (("position" >= 0))
);

CREATE TABLE public.essay_word_changes (
    id bigint NOT NULL,
    essay_id uuid NOT NULL,
    node_id uuid,
    user_id uuid,
    at timestamp with time zone NOT NULL,
    words_before integer NOT NULL,
    words_after integer NOT NULL,
    kind text NOT NULL,
    ends_change boolean NOT NULL,
    CONSTRAINT essay_word_changes_kind_valid CHECK ((kind = ANY (ARRAY['save'::text, 'remove'::text, 'restore'::text])))
);

ALTER TABLE public.essay_word_changes ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.essay_word_changes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    event text NOT NULL,
    goal_id uuid,
    source text NOT NULL,
    gained_at timestamp with time zone DEFAULT now() NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    check_off_cadence text,
    earned_goal_id uuid,
    earned_source text,
    check_off_day date,
    gold integer DEFAULT 0 NOT NULL,
    skirmish_id uuid,
    CONSTRAINT events_check_off_cadence_valid CHECK (((check_off_cadence IS NULL) OR (check_off_cadence = ANY (ARRAY['daily'::text, 'weekly'::text, 'monthly'::text]))))
);

CREATE TABLE public.feedback (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    user_id uuid,
    text text NOT NULL,
    CONSTRAINT feedback_text_valid CHECK (((char_length(text) >= 1) AND (char_length(text) <= 4000)))
);

CREATE TABLE public.fights (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    started_by uuid,
    grimoire_id uuid,
    monster text NOT NULL,
    started_at timestamp with time zone NOT NULL,
    fled_at timestamp with time zone,
    fled_by uuid,
    closed_at timestamp with time zone,
    closed_by uuid,
    deadline timestamp with time zone,
    result jsonb
);

CREATE TABLE public.goal_invitations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    goal_id uuid NOT NULL,
    invitee_id uuid NOT NULL,
    inviter_id uuid,
    token_hash text,
    link_expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT goal_invitations_link_complete CHECK (((token_hash IS NULL) = (link_expires_at IS NULL)))
);

CREATE TABLE public.goal_labels (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    goal_id uuid NOT NULL,
    name text NOT NULL,
    "position" integer NOT NULL,
    CONSTRAINT goal_labels_name_valid CHECK (((name = btrim(name)) AND ((char_length(name) >= 1) AND (char_length(name) <= 80)) AND (name !~ U&'[\000A\000D\2028\2029]'::text)))
);

CREATE TABLE public.goal_members (
    goal_id uuid NOT NULL,
    user_id uuid NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.goal_pins (
    user_id uuid NOT NULL,
    goal_id uuid NOT NULL,
    "position" integer NOT NULL,
    "row" integer,
    shown_passage_ids uuid[]
);

CREATE TABLE public.goal_postponements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    goal_id uuid NOT NULL,
    user_id uuid NOT NULL,
    started_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    ended_at timestamp with time zone,
    CONSTRAINT goal_postponements_ends_after_start CHECK (((ended_at IS NULL) OR (ended_at >= started_at)))
);

CREATE TABLE public.goal_status_changes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    goal_id uuid NOT NULL,
    status text NOT NULL,
    changed_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT goal_status_changes_status_valid CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'deleted'::text])))
);

CREATE TABLE public.goals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    user_id uuid NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    starting_context text,
    next_task_number integer DEFAULT 1 NOT NULL,
    CONSTRAINT goals_name_valid CHECK (((name = btrim(name)) AND ((char_length(name) >= 1) AND (char_length(name) <= 80)) AND (name !~ U&'[\0001-\001F\007F-\009F\2028\2029]'::text))),
    CONSTRAINT goals_starting_context_valid CHECK (((starting_context IS NULL) OR (char_length(starting_context) <= 2000))),
    CONSTRAINT goals_status_valid CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'deleted'::text])))
);

CREATE TABLE public.oauth_access_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token text NOT NULL,
    client_id text NOT NULL,
    session_id uuid,
    user_id uuid,
    reference_id text,
    authorization_code_id text,
    resources text[],
    requested_user_info_claims text[],
    refresh_id uuid,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked timestamp with time zone,
    confirmation jsonb,
    scopes text[] NOT NULL
);

CREATE TABLE public.oauth_client_assertions (
    id text NOT NULL,
    expires_at timestamp with time zone NOT NULL
);

CREATE TABLE public.oauth_client_resources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id text NOT NULL,
    resource_id text NOT NULL,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.oauth_clients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id text NOT NULL,
    client_secret text,
    client_discovery_id text,
    disabled boolean DEFAULT false,
    skip_consent boolean,
    enable_end_session boolean,
    subject_type text,
    scopes text[],
    client_credentials_scopes text[] DEFAULT '{}'::text[],
    user_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    name text,
    uri text,
    icon text,
    contacts text[],
    tos text,
    policy text,
    software_id text,
    software_version text,
    software_statement text,
    redirect_uris text[] NOT NULL,
    post_logout_redirect_uris text[],
    backchannel_logout_uri text,
    backchannel_logout_session_required boolean,
    token_endpoint_auth_method text,
    application_type text,
    jwks text,
    jwks_uri text,
    grant_types text[],
    response_types text[],
    require_pkce boolean,
    dpop_bound_access_tokens boolean DEFAULT false,
    reference_id text,
    metadata jsonb
);

CREATE TABLE public.oauth_consents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id text NOT NULL,
    user_id uuid,
    reference_id text,
    resources text[],
    requested_user_info_claims text[],
    scopes text[] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.oauth_refresh_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token text NOT NULL,
    client_id text NOT NULL,
    session_id uuid,
    user_id uuid NOT NULL,
    reference_id text,
    authorization_code_id text,
    resources text[],
    requested_user_info_claims text[],
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked timestamp with time zone,
    rotated_at timestamp with time zone,
    rotation_replay_response text,
    rotation_replay_expires_at timestamp with time zone,
    auth_time timestamp with time zone,
    confirmation jsonb,
    scopes text[] NOT NULL
);

CREATE TABLE public.oauth_resources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    identifier text NOT NULL,
    name text NOT NULL,
    access_token_ttl integer,
    refresh_token_ttl integer,
    signing_algorithm text,
    signing_key_id text,
    allowed_scopes text[],
    custom_claims jsonb,
    dpop_bound_access_tokens_required boolean DEFAULT false,
    disabled boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    policy_version integer DEFAULT 1,
    metadata jsonb
);

CREATE TABLE public.page_speeds (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    at timestamp with time zone DEFAULT now() NOT NULL,
    page_load_id uuid NOT NULL,
    user_id uuid NOT NULL,
    route text NOT NULL,
    device text NOT NULL,
    release text,
    metric text NOT NULL,
    value double precision NOT NULL
);

CREATE TABLE public.page_views (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    at timestamp with time zone DEFAULT now() NOT NULL,
    page_load_id uuid NOT NULL,
    user_id uuid NOT NULL,
    goal_id uuid,
    route text NOT NULL,
    device text NOT NULL,
    release text,
    fight_id uuid,
    monster text,
    monster_health double precision,
    player_health double precision,
    fight_state text,
    fight_ended_at timestamp with time zone
);

CREATE TABLE public.passage_changes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    passage_id uuid NOT NULL,
    version integer NOT NULL,
    inverse jsonb
);

CREATE TABLE public.passage_schedules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    passage_id uuid NOT NULL,
    days integer[] NOT NULL,
    start_minute integer NOT NULL,
    end_minute integer NOT NULL,
    color integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT passage_schedules_color_valid CHECK ((color = ANY (ARRAY[0, 1, 2]))),
    CONSTRAINT passage_schedules_days_valid CHECK (((cardinality(days) > 0) AND (days <@ ARRAY[0, 1, 2, 3, 4, 5, 6]))),
    CONSTRAINT passage_schedules_minutes_valid CHECK (((start_minute >= 0) AND (start_minute < end_minute) AND (end_minute < 1440)))
);

CREATE TABLE public.passage_snoozes (
    user_id uuid NOT NULL,
    passage_id uuid NOT NULL,
    snoozed_on date NOT NULL
);

CREATE TABLE public.passages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    goal_id uuid NOT NULL,
    "position" integer NOT NULL,
    name text,
    check_off text DEFAULT 'Complete'::text NOT NULL,
    uncheck text DEFAULT 'Reopen'::text NOT NULL,
    type text NOT NULL,
    version integer DEFAULT 0 NOT NULL,
    pinned_position integer,
    pinned_row integer,
    essay_word_goal integer,
    days integer[] DEFAULT '{}'::integer[] NOT NULL,
    CONSTRAINT passages_days_valid CHECK (((days <@ ARRAY[1, 2, 3, 4, 5, 6, 7]) AND (cardinality(days) <= 7))),
    CONSTRAINT passages_essay_word_goal_valid CHECK (((essay_word_goal IS NULL) OR ((type = 'essay'::text) AND (essay_word_goal > 0)))),
    CONSTRAINT passages_name_valid CHECK (((name = btrim(name)) AND ((char_length(name) >= 1) AND (char_length(name) <= 80)) AND (name !~ U&'[\000A\000D\2028\2029]'::text))),
    CONSTRAINT passages_named_valid CHECK (((name IS NULL) = (type = ANY (ARRAY['habit'::text, 'task'::text, 'tally'::text])))),
    CONSTRAINT passages_type_valid CHECK ((type = ANY (ARRAY['habit'::text, 'task'::text, 'tally'::text, 'zotero-collection'::text, 'essay'::text])))
);

CREATE TABLE public.potions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid,
    kind text NOT NULL,
    price integer NOT NULL,
    bought_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    used_on uuid,
    restored integer DEFAULT 0 NOT NULL,
    skirmish_id uuid
);

CREATE TABLE public.priority_matches (
    id bigint NOT NULL,
    user_id uuid NOT NULL,
    item_id uuid NOT NULL,
    opponent_id uuid NOT NULL,
    score double precision NOT NULL,
    rating double precision NOT NULL,
    deviation double precision NOT NULL,
    volatility double precision NOT NULL
);

ALTER TABLE public.priority_matches ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.priority_matches_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.rate_limits (
    key text NOT NULL,
    count integer NOT NULL,
    window_started_at timestamp with time zone NOT NULL
);

CREATE TABLE public.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token text NOT NULL,
    user_id uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    ip_address text,
    user_agent text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.shared_healing (
    user_id uuid NOT NULL,
    event_id uuid NOT NULL
);

CREATE TABLE public.skirmish_fighters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    skirmish_id uuid NOT NULL,
    user_id uuid NOT NULL,
    nickname text DEFAULT 'Fighter'::text NOT NULL,
    joined_at timestamp with time zone NOT NULL,
    left_at timestamp with time zone,
    is_removed boolean DEFAULT false NOT NULL,
    result jsonb,
    CONSTRAINT skirmish_fighters_nickname_valid CHECK (((nickname = btrim(nickname)) AND ((char_length(nickname) >= 1) AND (char_length(nickname) <= 24)) AND (nickname !~ U&'[\000A\000D\2028\2029]'::text)))
);

CREATE TABLE public.skirmish_words (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    skirmish_id uuid NOT NULL,
    user_id uuid NOT NULL,
    at timestamp with time zone NOT NULL,
    words integer NOT NULL,
    CONSTRAINT skirmish_words_valid CHECK ((words > 0))
);

CREATE TABLE public.skirmishes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    host_id uuid,
    monster text NOT NULL,
    work_minutes integer,
    break_minutes integer,
    is_open boolean DEFAULT true NOT NULL,
    started_at timestamp with time zone NOT NULL,
    ended_at timestamp with time zone,
    outcome text,
    CONSTRAINT skirmishes_timer_valid CHECK (((work_minutes IS NULL) = (break_minutes IS NULL)))
);

CREATE TABLE public.tally_days (
    goal_id uuid NOT NULL,
    task_id uuid NOT NULL,
    local_date date NOT NULL,
    total numeric(18,6) NOT NULL
);

CREATE TABLE public.task_snoozes (
    user_id uuid NOT NULL,
    task_id uuid NOT NULL,
    snoozed_on date NOT NULL
);

CREATE TABLE public.tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    goal_id uuid NOT NULL,
    passage_id uuid NOT NULL,
    "position" integer NOT NULL,
    text text NOT NULL,
    task_number integer,
    checked_off boolean DEFAULT false NOT NULL,
    recurring boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    checked_off_on date,
    cadence text DEFAULT 'daily'::text NOT NULL,
    recurring_since timestamp with time zone,
    moved_at timestamp with time zone,
    label_id uuid,
    days integer[] DEFAULT '{1,2,3,4,5,6,7}'::integer[] NOT NULL,
    aim_times integer DEFAULT 1 NOT NULL,
    scheduled_since timestamp with time zone,
    CONSTRAINT tasks_aim_times_valid CHECK (((aim_times >= 1) AND (aim_times <= 31))),
    CONSTRAINT tasks_cadence_valid CHECK ((cadence = ANY (ARRAY['daily'::text, 'weekly'::text, 'monthly'::text]))),
    CONSTRAINT tasks_days_valid CHECK (((days <@ ARRAY[1, 2, 3, 4, 5, 6, 7]) AND (cardinality(days) <= 7))),
    CONSTRAINT tasks_text_valid CHECK (((text = btrim(text)) AND ((char_length(text) >= 1) AND (char_length(text) <= 200)) AND (text !~ U&'[\000A\000D\2028\2029]'::text)))
);

CREATE TABLE public.usage_totals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    period text NOT NULL,
    starts_on date NOT NULL,
    kind text NOT NULL,
    name text NOT NULL,
    outcome text NOT NULL,
    count integer NOT NULL,
    accounts integer NOT NULL
);

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    session_epoch integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    name text,
    role text DEFAULT 'user'::text NOT NULL,
    account_state text DEFAULT 'signed_up'::text NOT NULL,
    time_zone text DEFAULT 'UTC'::text NOT NULL,
    health_since timestamp with time zone DEFAULT now() NOT NULL,
    home_pins jsonb,
    email_verified boolean DEFAULT true NOT NULL,
    image text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    is_test_account boolean DEFAULT false NOT NULL,
    is_analytics_on boolean DEFAULT true NOT NULL,
    is_prioritize_on boolean DEFAULT false NOT NULL,
    skirmish_pins jsonb,
    CONSTRAINT users_account_state_valid CHECK ((account_state = ANY (ARRAY['invited'::text, 'signed_up'::text]))),
    CONSTRAINT users_email_normalized CHECK (((email = lower(btrim(email))) AND (email <> ''::text))),
    CONSTRAINT users_name_valid CHECK (((name IS NULL) OR ((name = btrim(name)) AND ((char_length(name) >= 1) AND (char_length(name) <= 60)) AND (name !~ U&'[\000A\000D\2028\2029]'::text)))),
    CONSTRAINT users_role_valid CHECK ((role = ANY (ARRAY['user'::text, 'admin'::text])))
);

CREATE TABLE public.verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.zotero_authorizations (
    token text NOT NULL,
    secret text NOT NULL,
    user_id uuid NOT NULL,
    return_to text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.zotero_connections (
    user_id uuid NOT NULL,
    zotero_user_id text NOT NULL,
    username text NOT NULL,
    api_key text NOT NULL,
    connected_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.zotero_passages (
    passage_id uuid NOT NULL,
    goal_id uuid NOT NULL,
    zotero_user_id text NOT NULL,
    collection_key text NOT NULL,
    collection_name text NOT NULL,
    custom_name boolean DEFAULT false NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    sync_started_at timestamp with time zone,
    unavailable text,
    last_sync jsonb DEFAULT '{"at": "2026-12-24T00:00:00Z", "kind": "synced"}'::jsonb NOT NULL,
    reordered boolean DEFAULT false NOT NULL,
    checkable boolean DEFAULT false NOT NULL,
    last_sync_problem text,
    items_version text,
    CONSTRAINT zotero_passages_last_sync_problem_valid CHECK ((last_sync_problem = ANY (ARRAY['access-ended'::text, 'collection-missing'::text, 'other-account'::text, 'zotero-unavailable'::text, 'zotero-busy'::text, 'collection-too-large'::text, 'site-fault'::text]))),
    CONSTRAINT zotero_passages_unavailable_valid CHECK ((unavailable = ANY (ARRAY['access-ended'::text, 'collection-missing'::text, 'other-account'::text])))
);

CREATE TABLE public.zotero_references (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    goal_id uuid NOT NULL,
    passage_id uuid NOT NULL,
    item_key text NOT NULL,
    "position" integer NOT NULL,
    entry jsonb NOT NULL,
    search_text text,
    href text,
    checked boolean DEFAULT false NOT NULL,
    buried boolean DEFAULT false NOT NULL,
    default_citation_text text,
    checked_at timestamp with time zone
);

INSERT INTO public.goal_labels (id, goal_id, name, "position") VALUES ('2e4f59a1-0602-4c32-a4cf-ed7c0fda4837', '1a699b43-2e58-4121-b1c4-585d7656da10', 'Tasks', 0);

INSERT INTO public.goal_pins (user_id, goal_id, "position", "row", shown_passage_ids) VALUES ('8e3440d9-d11e-4853-8740-0d4a02b2cee1', '1a699b43-2e58-4121-b1c4-585d7656da10', 0, NULL, NULL);

INSERT INTO public.goals (id, name, created_at, user_id, status, starting_context, next_task_number) VALUES ('1a699b43-2e58-4121-b1c4-585d7656da10', 'Life', '2027-01-01 04:11:17.743967+00', '8e3440d9-d11e-4853-8740-0d4a02b2cee1', 'active', NULL, 3);

INSERT INTO public.oauth_clients (id, client_id, client_secret, client_discovery_id, disabled, skip_consent, enable_end_session, subject_type, scopes, client_credentials_scopes, user_id, created_at, updated_at, name, uri, icon, contacts, tos, policy, software_id, software_version, software_statement, redirect_uris, post_logout_redirect_uris, backchannel_logout_uri, backchannel_logout_session_required, token_endpoint_auth_method, application_type, jwks, jwks_uri, grant_types, response_types, require_pkce, dpop_bound_access_tokens, reference_id, metadata) VALUES ('437b9b8b-8dac-4998-9c69-d07270bf2d20', 'drudgery-cli', NULL, NULL, false, NULL, NULL, NULL, '{offline_access,analytics:read,analytics:read-all,feedback:read,feedback:read-all}', '{}', NULL, '2027-01-01 04:11:17.743967+00', '2027-01-01 04:11:17.743967+00', 'Drudgery command line', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '{http://127.0.0.1/callback}', NULL, NULL, NULL, 'none', 'native', NULL, NULL, '{authorization_code,refresh_token,urn:ietf:params:oauth:grant-type:device_code}', '{code}', true, false, NULL, NULL);

INSERT INTO public.passages (id, goal_id, "position", name, check_off, uncheck, type, version, pinned_position, pinned_row, essay_word_goal, days) VALUES ('41b96079-4c40-48c0-ad71-1b869708f988', '1a699b43-2e58-4121-b1c4-585d7656da10', 0, NULL, 'Complete', 'Reopen', 'habit', 0, NULL, NULL, NULL, '{}');
INSERT INTO public.passages (id, goal_id, "position", name, check_off, uncheck, type, version, pinned_position, pinned_row, essay_word_goal, days) VALUES ('05ede10a-0c9f-4d3c-9035-910b57fb341b', '1a699b43-2e58-4121-b1c4-585d7656da10', 2, NULL, 'Complete', 'Reopen', 'tally', 0, NULL, NULL, NULL, '{}');
INSERT INTO public.passages (id, goal_id, "position", name, check_off, uncheck, type, version, pinned_position, pinned_row, essay_word_goal, days) VALUES ('1aadd959-3b9f-441c-9900-1de428dd0541', '1a699b43-2e58-4121-b1c4-585d7656da10', 1, NULL, 'Complete', 'Reopen', 'task', 0, 0, NULL, NULL, '{}');

INSERT INTO public.tasks (id, goal_id, passage_id, "position", text, task_number, checked_off, recurring, created_at, checked_off_on, cadence, recurring_since, moved_at, label_id, days, aim_times, scheduled_since) VALUES ('ea2dbd86-a88b-46de-9a97-e09c15f7a4c1', '1a699b43-2e58-4121-b1c4-585d7656da10', '41b96079-4c40-48c0-ad71-1b869708f988', 0, 'Make Progress', 1, false, true, '2027-01-01 04:11:17.743967+00', NULL, 'daily', '2027-01-01 04:11:17.743967+00', NULL, NULL, '{1,2,3,4,5,6,7}', 1, NULL);
INSERT INTO public.tasks (id, goal_id, passage_id, "position", text, task_number, checked_off, recurring, created_at, checked_off_on, cadence, recurring_since, moved_at, label_id, days, aim_times, scheduled_since) VALUES ('5b77023f-4f72-416c-99d1-de1376a71d6f', '1a699b43-2e58-4121-b1c4-585d7656da10', '41b96079-4c40-48c0-ad71-1b869708f988', 1, 'Make Easier', 2, false, true, '2027-01-01 04:11:17.743967+00', NULL, 'daily', '2027-01-01 04:11:17.743967+00', NULL, NULL, '{1,2,3,4,5,6,7}', 1, NULL);

INSERT INTO public.users (id, email, session_epoch, created_at, name, role, account_state, time_zone, health_since, home_pins, email_verified, image, updated_at, is_admin, is_test_account, is_analytics_on, is_prioritize_on, skirmish_pins) VALUES ('8e3440d9-d11e-4853-8740-0d4a02b2cee1', 'me@modestprogress.com', 0, '2027-01-01 04:11:17.743967+00', NULL, 'admin', 'signed_up', 'UTC', '2027-01-01 04:11:17.743967+00', NULL, true, NULL, '2027-01-01 04:11:17.743967+00', false, false, true, false, NULL);

SELECT pg_catalog.setval('public.essay_word_changes_id_seq', 1, false);

SELECT pg_catalog.setval('public.priority_matches_id_seq', 1, false);

ALTER TABLE ONLY public.account_timers
    ADD CONSTRAINT account_timers_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.action_events
    ADD CONSTRAINT action_events_combine_key_unique UNIQUE (combine_key);

ALTER TABLE ONLY public.action_events
    ADD CONSTRAINT action_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.device_codes
    ADD CONSTRAINT device_codes_device_code_unique UNIQUE (device_code);

ALTER TABLE ONLY public.device_codes
    ADD CONSTRAINT device_codes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.device_codes
    ADD CONSTRAINT device_codes_user_code_unique UNIQUE (user_code);

ALTER TABLE ONLY public.error_events
    ADD CONSTRAINT error_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.error_groups
    ADD CONSTRAINT error_groups_fingerprint_unique UNIQUE (fingerprint);

ALTER TABLE ONLY public.error_groups
    ADD CONSTRAINT error_groups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.essay_citations
    ADD CONSTRAINT essay_citations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.essay_notes
    ADD CONSTRAINT essay_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.essay_outline_nodes
    ADD CONSTRAINT essay_outline_nodes_essay_id_id_unique UNIQUE (essay_id, id);

ALTER TABLE ONLY public.essay_outline_nodes
    ADD CONSTRAINT essay_outline_nodes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.essay_word_changes
    ADD CONSTRAINT essay_word_changes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fights
    ADD CONSTRAINT fights_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.goal_invitations
    ADD CONSTRAINT goal_invitations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.goal_invitations
    ADD CONSTRAINT goal_invitations_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.goal_labels
    ADD CONSTRAINT goal_labels_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.goal_pins
    ADD CONSTRAINT goal_pins_user_id_goal_id_unique UNIQUE (user_id, goal_id);

ALTER TABLE ONLY public.goal_postponements
    ADD CONSTRAINT goal_postponements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.goal_status_changes
    ADD CONSTRAINT goal_status_changes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.goals
    ADD CONSTRAINT goals_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.oauth_access_tokens
    ADD CONSTRAINT oauth_access_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.oauth_access_tokens
    ADD CONSTRAINT oauth_access_tokens_token_unique UNIQUE (token);

ALTER TABLE ONLY public.oauth_client_assertions
    ADD CONSTRAINT oauth_client_assertions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.oauth_client_resources
    ADD CONSTRAINT oauth_client_resources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.oauth_clients
    ADD CONSTRAINT oauth_clients_client_id_unique UNIQUE (client_id);

ALTER TABLE ONLY public.oauth_clients
    ADD CONSTRAINT oauth_clients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.oauth_consents
    ADD CONSTRAINT oauth_consents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.oauth_refresh_tokens
    ADD CONSTRAINT oauth_refresh_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.oauth_refresh_tokens
    ADD CONSTRAINT oauth_refresh_tokens_token_unique UNIQUE (token);

ALTER TABLE ONLY public.oauth_resources
    ADD CONSTRAINT oauth_resources_identifier_unique UNIQUE (identifier);

ALTER TABLE ONLY public.oauth_resources
    ADD CONSTRAINT oauth_resources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.page_speeds
    ADD CONSTRAINT page_speeds_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.page_speeds
    ADD CONSTRAINT page_speeds_user_id_page_load_id_metric_unique UNIQUE (user_id, page_load_id, metric);

ALTER TABLE ONLY public.page_views
    ADD CONSTRAINT page_views_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.passage_changes
    ADD CONSTRAINT passage_changes_passage_id_version_unique UNIQUE (passage_id, version);

ALTER TABLE ONLY public.passage_changes
    ADD CONSTRAINT passage_changes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.passage_schedules
    ADD CONSTRAINT passage_schedules_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.passages
    ADD CONSTRAINT passages_goal_id_id_unique UNIQUE (goal_id, id);

ALTER TABLE ONLY public.passages
    ADD CONSTRAINT passages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.potions
    ADD CONSTRAINT potions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.priority_matches
    ADD CONSTRAINT priority_matches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_token_unique UNIQUE (token);

ALTER TABLE ONLY public.skirmish_fighters
    ADD CONSTRAINT skirmish_fighters_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.skirmish_words
    ADD CONSTRAINT skirmish_words_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.skirmishes
    ADD CONSTRAINT skirmishes_code_unique UNIQUE (code);

ALTER TABLE ONLY public.skirmishes
    ADD CONSTRAINT skirmishes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.usage_totals
    ADD CONSTRAINT usage_totals_period_starts_on_kind_name_outcome_unique UNIQUE (period, starts_on, kind, name, outcome);

ALTER TABLE ONLY public.usage_totals
    ADD CONSTRAINT usage_totals_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.verifications
    ADD CONSTRAINT verifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.zotero_authorizations
    ADD CONSTRAINT zotero_authorizations_pkey PRIMARY KEY (token);

ALTER TABLE ONLY public.zotero_connections
    ADD CONSTRAINT zotero_connections_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.zotero_passages
    ADD CONSTRAINT zotero_passages_pkey PRIMARY KEY (passage_id);

ALTER TABLE ONLY public.zotero_references
    ADD CONSTRAINT zotero_references_pkey PRIMARY KEY (id);

CREATE INDEX accounts_user_id_idx ON public.accounts USING btree (user_id);

CREATE INDEX action_events_at_idx ON public.action_events USING btree (at);

CREATE INDEX action_events_fight_id_idx ON public.action_events USING btree (fight_id);

CREATE INDEX action_events_goal_id_idx ON public.action_events USING btree (goal_id);

CREATE INDEX action_events_passage_id_idx ON public.action_events USING btree (passage_id);

CREATE INDEX action_events_user_id_at_idx ON public.action_events USING btree (user_id, at);

CREATE INDEX device_codes_expires_at_idx ON public.device_codes USING btree (expires_at);

CREATE INDEX device_codes_user_id_idx ON public.device_codes USING btree (user_id);

CREATE INDEX error_events_at_idx ON public.error_events USING btree (at);

CREATE INDEX error_events_goal_id_idx ON public.error_events USING btree (goal_id);

CREATE INDEX error_events_group_id_at_idx ON public.error_events USING btree (group_id, at);

CREATE INDEX error_events_user_id_at_idx ON public.error_events USING btree (user_id, at);

CREATE INDEX error_groups_first_seen_at_idx ON public.error_groups USING btree (first_seen_at);

CREATE INDEX error_groups_last_seen_at_idx ON public.error_groups USING btree (last_seen_at);

CREATE INDEX essay_citations_node_id_idx ON public.essay_citations USING btree (node_id);

CREATE INDEX essay_citations_reference_id_idx ON public.essay_citations USING btree (reference_id) WHERE (reference_id IS NOT NULL);

CREATE INDEX essay_notes_essay_id_created_at_idx ON public.essay_notes USING btree (essay_id, created_at);

CREATE INDEX essay_outline_nodes_essay_id_parent_id_position_idx ON public.essay_outline_nodes USING btree (essay_id, parent_id, "position");

CREATE INDEX essay_word_changes_essay_id_at_idx ON public.essay_word_changes USING btree (essay_id, at);

CREATE INDEX essay_word_changes_node_id_idx ON public.essay_word_changes USING btree (node_id) WHERE (node_id IS NOT NULL);

CREATE INDEX essay_word_changes_user_id_at_idx ON public.essay_word_changes USING btree (user_id, at);

CREATE INDEX events_goal_id_event_source_idx ON public.events USING btree (goal_id, event, source);

CREATE INDEX events_skirmish_id_idx ON public.events USING btree (skirmish_id) WHERE (skirmish_id IS NOT NULL);

CREATE INDEX events_user_id_event_idx ON public.events USING btree (user_id, event);

CREATE INDEX feedback_user_id_sent_at_idx ON public.feedback USING btree (user_id, sent_at);

CREATE UNIQUE INDEX fights_one_open_home_idx ON public.fights USING btree (user_id) WHERE (closed_at IS NULL);

CREATE INDEX fights_user_id_started_at_idx ON public.fights USING btree (user_id, started_at);

CREATE UNIQUE INDEX goal_invitations_goal_id_invitee_id_idx ON public.goal_invitations USING btree (goal_id, invitee_id);

CREATE INDEX goal_invitations_invitee_id_idx ON public.goal_invitations USING btree (invitee_id);

CREATE UNIQUE INDEX goal_labels_goal_id_name_idx ON public.goal_labels USING btree (goal_id, lower(btrim(name, U&'\0009\000A\000B\000C\000D \00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'::text)));

CREATE UNIQUE INDEX goal_members_goal_id_user_id_idx ON public.goal_members USING btree (goal_id, user_id);

CREATE INDEX goal_members_user_id_idx ON public.goal_members USING btree (user_id);

CREATE INDEX goal_pins_goal_id_idx ON public.goal_pins USING btree (goal_id);

CREATE UNIQUE INDEX goal_postponements_open_idx ON public.goal_postponements USING btree (goal_id, user_id) WHERE (ended_at IS NULL);

CREATE INDEX goal_postponements_user_id_goal_id_idx ON public.goal_postponements USING btree (user_id, goal_id);

CREATE INDEX goal_status_changes_goal_id_changed_at_idx ON public.goal_status_changes USING btree (goal_id, changed_at);

CREATE INDEX goals_user_id_idx ON public.goals USING btree (user_id);

CREATE INDEX oauth_access_tokens_authorization_code_id_idx ON public.oauth_access_tokens USING btree (authorization_code_id);

CREATE INDEX oauth_access_tokens_client_id_idx ON public.oauth_access_tokens USING btree (client_id);

CREATE INDEX oauth_access_tokens_expires_at_idx ON public.oauth_access_tokens USING btree (expires_at);

CREATE INDEX oauth_access_tokens_refresh_id_idx ON public.oauth_access_tokens USING btree (refresh_id);

CREATE INDEX oauth_access_tokens_session_id_idx ON public.oauth_access_tokens USING btree (session_id);

CREATE INDEX oauth_access_tokens_user_id_idx ON public.oauth_access_tokens USING btree (user_id);

CREATE UNIQUE INDEX oauth_client_resources_client_id_resource_id_idx ON public.oauth_client_resources USING btree (client_id, resource_id);

CREATE INDEX oauth_client_resources_resource_id_idx ON public.oauth_client_resources USING btree (resource_id);

CREATE INDEX oauth_clients_user_id_idx ON public.oauth_clients USING btree (user_id);

CREATE INDEX oauth_consents_client_id_idx ON public.oauth_consents USING btree (client_id);

CREATE INDEX oauth_consents_user_id_idx ON public.oauth_consents USING btree (user_id);

CREATE INDEX oauth_refresh_tokens_authorization_code_id_idx ON public.oauth_refresh_tokens USING btree (authorization_code_id);

CREATE INDEX oauth_refresh_tokens_client_id_idx ON public.oauth_refresh_tokens USING btree (client_id);

CREATE INDEX oauth_refresh_tokens_expires_at_idx ON public.oauth_refresh_tokens USING btree (expires_at);

CREATE INDEX oauth_refresh_tokens_session_id_idx ON public.oauth_refresh_tokens USING btree (session_id);

CREATE INDEX oauth_refresh_tokens_user_id_idx ON public.oauth_refresh_tokens USING btree (user_id);

CREATE INDEX page_speeds_at_idx ON public.page_speeds USING btree (at);

CREATE INDEX page_speeds_user_id_at_idx ON public.page_speeds USING btree (user_id, at);

CREATE INDEX page_views_at_idx ON public.page_views USING btree (at);

CREATE INDEX page_views_fight_id_idx ON public.page_views USING btree (fight_id);

CREATE INDEX page_views_goal_id_idx ON public.page_views USING btree (goal_id);

CREATE INDEX page_views_user_id_at_idx ON public.page_views USING btree (user_id, at);

CREATE INDEX passage_schedules_passage_id_idx ON public.passage_schedules USING btree (passage_id);

CREATE INDEX passage_snoozes_passage_id_idx ON public.passage_snoozes USING btree (passage_id);

CREATE UNIQUE INDEX passage_snoozes_user_id_passage_id_idx ON public.passage_snoozes USING btree (user_id, passage_id);

CREATE UNIQUE INDEX passages_goal_id_list_kind_idx ON public.passages USING btree (goal_id, type) WHERE (type = ANY (ARRAY['habit'::text, 'task'::text, 'tally'::text]));

CREATE UNIQUE INDEX passages_goal_id_name_idx ON public.passages USING btree (goal_id, lower(btrim(name, U&'\0009\000A\000B\000C\000D \00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'::text)));

CREATE UNIQUE INDEX passages_goal_id_position_idx ON public.passages USING btree (goal_id, "position");

CREATE INDEX potions_owner_id_idx ON public.potions USING btree (owner_id);

CREATE INDEX potions_skirmish_id_idx ON public.potions USING btree (skirmish_id);

CREATE INDEX potions_used_on_idx ON public.potions USING btree (used_on);

CREATE INDEX priority_matches_user_id_item_id_id_idx ON public.priority_matches USING btree (user_id, item_id, id);

CREATE INDEX sessions_user_id_idx ON public.sessions USING btree (user_id);

CREATE INDEX shared_healing_event_id_idx ON public.shared_healing USING btree (event_id);

CREATE UNIQUE INDEX shared_healing_user_id_event_id_idx ON public.shared_healing USING btree (user_id, event_id);

CREATE UNIQUE INDEX skirmish_fighters_one_open_stay_idx ON public.skirmish_fighters USING btree (skirmish_id, user_id) WHERE (left_at IS NULL);

CREATE INDEX skirmish_fighters_user_id_joined_at_idx ON public.skirmish_fighters USING btree (user_id, joined_at);

CREATE INDEX skirmish_words_skirmish_id_idx ON public.skirmish_words USING btree (skirmish_id);

CREATE INDEX skirmish_words_user_id_idx ON public.skirmish_words USING btree (user_id);

CREATE INDEX tally_days_goal_id_idx ON public.tally_days USING btree (goal_id);

CREATE UNIQUE INDEX tally_days_task_id_local_date_idx ON public.tally_days USING btree (task_id, local_date);

CREATE INDEX task_snoozes_task_id_idx ON public.task_snoozes USING btree (task_id);

CREATE UNIQUE INDEX task_snoozes_user_id_task_id_idx ON public.task_snoozes USING btree (user_id, task_id);

CREATE UNIQUE INDEX tasks_goal_id_task_number_idx ON public.tasks USING btree (goal_id, task_number);

CREATE INDEX tasks_label_id_idx ON public.tasks USING btree (label_id);

CREATE INDEX tasks_passage_id_position_idx ON public.tasks USING btree (passage_id, "position");

CREATE INDEX verifications_identifier_idx ON public.verifications USING btree (identifier);

CREATE INDEX zotero_authorizations_user_id_idx ON public.zotero_authorizations USING btree (user_id);

CREATE UNIQUE INDEX zotero_references_passage_id_item_key_idx ON public.zotero_references USING btree (passage_id, item_key);

CREATE INDEX zotero_references_passage_id_position_idx ON public.zotero_references USING btree (passage_id, "position");

ALTER TABLE ONLY public.account_timers
    ADD CONSTRAINT account_timers_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.action_events
    ADD CONSTRAINT action_events_fight_id_skirmishes_id_fk FOREIGN KEY (fight_id) REFERENCES public.skirmishes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.action_events
    ADD CONSTRAINT action_events_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.action_events
    ADD CONSTRAINT action_events_passage_id_passages_id_fk FOREIGN KEY (passage_id) REFERENCES public.passages(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.action_events
    ADD CONSTRAINT action_events_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.device_codes
    ADD CONSTRAINT device_codes_oauth_client_id_oauth_clients_client_id_fk FOREIGN KEY (oauth_client_id) REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.device_codes
    ADD CONSTRAINT device_codes_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.error_events
    ADD CONSTRAINT error_events_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.error_events
    ADD CONSTRAINT error_events_group_id_error_groups_id_fk FOREIGN KEY (group_id) REFERENCES public.error_groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.error_events
    ADD CONSTRAINT error_events_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.essay_citations
    ADD CONSTRAINT essay_citations_node_id_essay_outline_nodes_id_fk FOREIGN KEY (node_id) REFERENCES public.essay_outline_nodes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.essay_citations
    ADD CONSTRAINT essay_citations_reference_id_zotero_references_id_fk FOREIGN KEY (reference_id) REFERENCES public.zotero_references(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.essay_notes
    ADD CONSTRAINT essay_notes_essay_id_passages_id_fk FOREIGN KEY (essay_id) REFERENCES public.passages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.essay_outline_nodes
    ADD CONSTRAINT essay_outline_nodes_essay_id_passages_id_fk FOREIGN KEY (essay_id) REFERENCES public.passages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.essay_outline_nodes
    ADD CONSTRAINT essay_outline_nodes_saved_by_users_id_fk FOREIGN KEY (saved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.essay_outline_nodes
    ADD CONSTRAINT essay_outline_parent_fk FOREIGN KEY (essay_id, parent_id) REFERENCES public.essay_outline_nodes(essay_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.essay_word_changes
    ADD CONSTRAINT essay_word_changes_essay_id_passages_id_fk FOREIGN KEY (essay_id) REFERENCES public.passages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.essay_word_changes
    ADD CONSTRAINT essay_word_changes_node_id_essay_outline_nodes_id_fk FOREIGN KEY (node_id) REFERENCES public.essay_outline_nodes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.essay_word_changes
    ADD CONSTRAINT essay_word_changes_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_earned_goal_id_goals_id_fk FOREIGN KEY (earned_goal_id) REFERENCES public.goals(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_skirmish_id_skirmishes_id_fk FOREIGN KEY (skirmish_id) REFERENCES public.skirmishes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fights
    ADD CONSTRAINT fights_closed_by_users_id_fk FOREIGN KEY (closed_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fights
    ADD CONSTRAINT fights_fled_by_users_id_fk FOREIGN KEY (fled_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fights
    ADD CONSTRAINT fights_grimoire_id_grimoires_id_fk FOREIGN KEY (grimoire_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fights
    ADD CONSTRAINT fights_started_by_users_id_fk FOREIGN KEY (started_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fights
    ADD CONSTRAINT fights_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_invitations
    ADD CONSTRAINT goal_invitations_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_invitations
    ADD CONSTRAINT goal_invitations_invitee_id_users_id_fk FOREIGN KEY (invitee_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_invitations
    ADD CONSTRAINT goal_invitations_inviter_id_users_id_fk FOREIGN KEY (inviter_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goal_labels
    ADD CONSTRAINT goal_labels_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_members
    ADD CONSTRAINT goal_members_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_members
    ADD CONSTRAINT goal_members_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_pins
    ADD CONSTRAINT goal_pins_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_pins
    ADD CONSTRAINT goal_pins_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_postponements
    ADD CONSTRAINT goal_postponements_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_postponements
    ADD CONSTRAINT goal_postponements_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goal_status_changes
    ADD CONSTRAINT goal_status_changes_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goals
    ADD CONSTRAINT goals_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_access_tokens
    ADD CONSTRAINT oauth_access_tokens_client_id_oauth_clients_client_id_fk FOREIGN KEY (client_id) REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_access_tokens
    ADD CONSTRAINT oauth_access_tokens_refresh_id_oauth_refresh_tokens_id_fk FOREIGN KEY (refresh_id) REFERENCES public.oauth_refresh_tokens(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_access_tokens
    ADD CONSTRAINT oauth_access_tokens_session_id_sessions_id_fk FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.oauth_access_tokens
    ADD CONSTRAINT oauth_access_tokens_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_client_resources
    ADD CONSTRAINT oauth_client_resources_client_id_oauth_clients_client_id_fk FOREIGN KEY (client_id) REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_client_resources
    ADD CONSTRAINT oauth_client_resources_resource_id_oauth_resources_identifier_f FOREIGN KEY (resource_id) REFERENCES public.oauth_resources(identifier) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_clients
    ADD CONSTRAINT oauth_clients_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_consents
    ADD CONSTRAINT oauth_consents_client_id_oauth_clients_client_id_fk FOREIGN KEY (client_id) REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_consents
    ADD CONSTRAINT oauth_consents_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_refresh_tokens
    ADD CONSTRAINT oauth_refresh_tokens_client_id_oauth_clients_client_id_fk FOREIGN KEY (client_id) REFERENCES public.oauth_clients(client_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.oauth_refresh_tokens
    ADD CONSTRAINT oauth_refresh_tokens_session_id_sessions_id_fk FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.oauth_refresh_tokens
    ADD CONSTRAINT oauth_refresh_tokens_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.page_speeds
    ADD CONSTRAINT page_speeds_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.page_views
    ADD CONSTRAINT page_views_fight_id_skirmishes_id_fk FOREIGN KEY (fight_id) REFERENCES public.skirmishes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.page_views
    ADD CONSTRAINT page_views_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.page_views
    ADD CONSTRAINT page_views_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.passage_changes
    ADD CONSTRAINT passage_changes_passage_id_passages_id_fk FOREIGN KEY (passage_id) REFERENCES public.passages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.passage_schedules
    ADD CONSTRAINT passage_schedules_passage_id_passages_id_fk FOREIGN KEY (passage_id) REFERENCES public.passages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.passage_snoozes
    ADD CONSTRAINT passage_snoozes_passage_id_passages_id_fk FOREIGN KEY (passage_id) REFERENCES public.passages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.passage_snoozes
    ADD CONSTRAINT passage_snoozes_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.passages
    ADD CONSTRAINT passages_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.potions
    ADD CONSTRAINT potions_owner_id_users_id_fk FOREIGN KEY (owner_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.potions
    ADD CONSTRAINT potions_skirmish_id_skirmishes_id_fk FOREIGN KEY (skirmish_id) REFERENCES public.skirmishes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.potions
    ADD CONSTRAINT potions_used_on_users_id_fk FOREIGN KEY (used_on) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.priority_matches
    ADD CONSTRAINT priority_matches_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.shared_healing
    ADD CONSTRAINT shared_healing_event_id_events_id_fk FOREIGN KEY (event_id) REFERENCES public.events(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.shared_healing
    ADD CONSTRAINT shared_healing_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.skirmish_fighters
    ADD CONSTRAINT skirmish_fighters_skirmish_id_skirmishes_id_fk FOREIGN KEY (skirmish_id) REFERENCES public.skirmishes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.skirmish_fighters
    ADD CONSTRAINT skirmish_fighters_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.skirmish_words
    ADD CONSTRAINT skirmish_words_skirmish_id_skirmishes_id_fk FOREIGN KEY (skirmish_id) REFERENCES public.skirmishes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.skirmish_words
    ADD CONSTRAINT skirmish_words_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.skirmishes
    ADD CONSTRAINT skirmishes_host_id_users_id_fk FOREIGN KEY (host_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.tally_days
    ADD CONSTRAINT tally_days_goal_id_goals_id_fk FOREIGN KEY (goal_id) REFERENCES public.goals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.task_snoozes
    ADD CONSTRAINT task_snoozes_task_id_tasks_id_fk FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.task_snoozes
    ADD CONSTRAINT task_snoozes_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_goal_id_passage_id_passages_goal_id_id_fk FOREIGN KEY (goal_id, passage_id) REFERENCES public.passages(goal_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_label_id_goal_labels_id_fk FOREIGN KEY (label_id) REFERENCES public.goal_labels(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.zotero_authorizations
    ADD CONSTRAINT zotero_authorizations_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.zotero_connections
    ADD CONSTRAINT zotero_connections_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.zotero_passages
    ADD CONSTRAINT zotero_passages_passage_fk FOREIGN KEY (goal_id, passage_id) REFERENCES public.passages(goal_id, id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY public.zotero_references
    ADD CONSTRAINT zotero_references_passage_fk FOREIGN KEY (goal_id, passage_id) REFERENCES public.passages(goal_id, id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY public.zotero_references
    ADD CONSTRAINT zotero_references_passage_id_zotero_passages_passage_id_fk FOREIGN KEY (passage_id) REFERENCES public.zotero_passages(passage_id) ON DELETE CASCADE;
