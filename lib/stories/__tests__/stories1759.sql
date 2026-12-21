-- Local-only fixture. Selected tables and indexes from MusicNerdDatabase
-- supabase/migrations/20261212021852_baseline.sql, using PGlite's UUID generator.
CREATE TABLE IF NOT EXISTS "public"."artist_research_jobs" (
    "id" "uuid" DEFAULT gen_random_uuid() NOT NULL,
    "artist_id" "uuid" NOT NULL,
    "kind" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "cursor" integer DEFAULT 0 NOT NULL,
    "total" integer,
    "claimed_at" timestamp with time zone,
    "attempts" integer DEFAULT 0 NOT NULL,
    "last_error" "text",
    "state" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT ("now"() AT TIME ZONE 'utc'::"text") NOT NULL,
    "updated_at" timestamp with time zone DEFAULT ("now"() AT TIME ZONE 'utc'::"text") NOT NULL,
    "activity_id" "uuid",
    CONSTRAINT "artist_research_jobs_kind_check" CHECK (("kind" = ANY (ARRAY['social_ingest'::"text", 'caption_extract'::"text", 'lore_refresh'::"text", 'source_search'::"text", 'latest_refresh'::"text", 'source_extract'::"text", 'question_research'::"text", 'spotify_match'::"text", 'interview_prepare'::"text", 'catalog_match'::"text", 'unit_sync'::"text", 'stories_generate'::"text"]))),
    CONSTRAINT "artist_research_jobs_status_check" CHECK ((("status" = ANY (ARRAY['pending'::"text", 'running'::"text", 'done'::"text", 'failed'::"text"])) OR (("status" = 'queued'::"text") AND ("kind" = 'source_extract'::"text") AND (COALESCE(("state" ->> 'version'::"text"), ''::"text") = '2'::"text") AND (COALESCE(("state" ->> 'autoSourceId'::"text"), ''::"text") <> ''::"text"))))
);
CREATE TABLE IF NOT EXISTS "public"."stories" (
    "id" "uuid" DEFAULT gen_random_uuid() NOT NULL,
    "artist_id" "uuid" NOT NULL,
    "kind" "text" NOT NULL,
    "headline" "text" NOT NULL,
    "text" "text" NOT NULL,
    "source_url" "text",
    "source_title" "text",
    "image_url" "text",
    "cta_label" "text",
    "cta_url" "text",
    "created_at" timestamp with time zone DEFAULT ("now"() AT TIME ZONE 'utc'::"text") NOT NULL,
    "album_title" "text",
    "album_key" "text",
    "track_title" "text",
    "track_key" "text",
    CONSTRAINT "stories_cta_check" CHECK ((("kind" <> 'support'::"text") OR (("cta_label" IS NOT NULL) AND ("cta_url" IS NOT NULL)))),
    CONSTRAINT "stories_kind_check" CHECK (("kind" = ANY (ARRAY['artist'::"text", 'album'::"text", 'track'::"text", 'discovery'::"text", 'support'::"text"]))),
    CONSTRAINT "stories_level_check" CHECK (((("kind" <> 'track'::"text") OR ("track_key" IS NOT NULL)) AND (("kind" <> 'album'::"text") OR (("album_key" IS NOT NULL) AND ("track_key" IS NULL))))),
    CONSTRAINT "stories_source_check" CHECK ((("kind" = 'support'::"text") OR (("source_url" IS NOT NULL) AND ("source_title" IS NOT NULL))))
);
-- xdjs/MusicNerdDatabase story_artists: the other artists a story also belongs to.
CREATE TABLE IF NOT EXISTS "public"."story_artists" (
    "story_id" "uuid" NOT NULL,
    "artist_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "story_artists_pkey" PRIMARY KEY ("story_id", "artist_id")
);
CREATE UNIQUE INDEX "artist_research_jobs_one_live" ON "public"."artist_research_jobs" USING "btree" ("artist_id", "kind") WHERE ("status" = ANY (ARRAY['pending'::"text", 'running'::"text"]));
CREATE INDEX "stories_artist_track_album" ON "public"."stories" USING "btree" ("artist_id", "track_key", "album_key", "created_at");

-- Minimal baseline source columns used by the public permission check.
create table artist_vault_sources(id uuid, artist_id uuid, url text, status text, publication text,
  origin text, updated_at timestamptz, file_path text, activity_id uuid, extracted_text text, snippet text);
create table artist_vault_source_versions(source_id uuid, artist_id uuid, captured_at timestamptz, snapshot jsonb);
create table artist_claims(artist_id uuid, status text);
create table artist_activity_events(id uuid, artist_id uuid, source_id uuid, actor_kind text,
  actor_user_id uuid, trigger text, action text);
create table artist_social_posts(artist_id uuid, url text, is_own_post boolean, raw jsonb,
  platform text, platform_post_id text, owner_username text, caption text, posted_at timestamptz);
-- The profile's current handle decides which saved Instagram captions are the artist's own.
create table artists(id uuid, name text, instagram text);
