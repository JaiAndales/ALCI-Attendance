export const schemaSql = String.raw`
CREATE TABLE IF NOT EXISTS administrators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  display_name text NOT NULL DEFAULT 'School Administrator',
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin','scanner')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE administrators ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'admin';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='administrators_role_check' AND conrelid='administrators'::regclass) THEN
    ALTER TABLE administrators ADD CONSTRAINT administrators_role_check CHECK (role IN ('admin','scanner'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS administrators_role_active_idx ON administrators (role, is_active);
CREATE UNIQUE INDEX IF NOT EXISTS administrators_username_lower_idx ON administrators (lower(username));

CREATE TABLE IF NOT EXISTS school_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton = true),
  school_name text NOT NULL DEFAULT 'Asian Learning Center Inc.',
  campus_location text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO school_settings(singleton) VALUES(true) ON CONFLICT(singleton) DO NOTHING;


CREATE TABLE IF NOT EXISTS school_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  start_year integer NOT NULL,
  end_year integer NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_year = start_year + 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS school_years_one_active_idx ON school_years (is_active) WHERE is_active;

CREATE TABLE IF NOT EXISTS grade_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_year_id uuid NOT NULL REFERENCES school_years(id),
  grade_level_id uuid NOT NULL REFERENCES grade_levels(id),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_year_id, grade_level_id, name),
  UNIQUE (id, grade_level_id, school_year_id)
);
CREATE INDEX IF NOT EXISTS sections_grade_year_idx ON sections (grade_level_id, school_year_id);

CREATE TABLE IF NOT EXISTS guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  contact_number text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS guardians_contact_idx ON guardians (contact_number);
ALTER TABLE guardians ALTER COLUMN contact_number DROP NOT NULL;
ALTER TABLE guardians ADD COLUMN IF NOT EXISTS relationship text NOT NULL DEFAULT 'Guardian';
ALTER TABLE guardians ADD COLUMN IF NOT EXISTS sms_notifications_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_code text NOT NULL UNIQUE,
  first_name text NOT NULL,
  middle_name text,
  last_name text NOT NULL,
  suffix text,
  date_of_birth date,
  sex text NOT NULL CHECK (sex IN ('female', 'male', 'unspecified')),
  grade_level_id uuid NOT NULL REFERENCES grade_levels(id),
  section_id uuid NOT NULL,
  school_year_id uuid NOT NULL REFERENCES school_years(id),
  guardian_id uuid REFERENCES guardians(id) ON DELETE SET NULL,
  address text,
  profile_picture_url text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'graduated', 'transferred', 'archived')),
  qr_nonce bytea NOT NULL,
  qr_token_hash text NOT NULL UNIQUE,
  qr_generation integer NOT NULL DEFAULT 1 CHECK (qr_generation > 0),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, student_code),
  FOREIGN KEY (section_id, grade_level_id, school_year_id)
    REFERENCES sections (id, grade_level_id, school_year_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS students_student_code_lower_idx ON students (lower(student_code));
CREATE INDEX IF NOT EXISTS students_name_idx ON students (lower(last_name), lower(first_name));
CREATE INDEX IF NOT EXISTS students_grade_section_status_idx ON students (grade_level_id, section_id, status);
CREATE INDEX IF NOT EXISTS students_school_year_idx ON students (school_year_id);
CREATE INDEX IF NOT EXISTS students_created_at_idx ON students (created_at DESC);

CREATE TABLE IF NOT EXISTS attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  attendance_date date NOT NULL,
  time_in timestamptz,
  time_out timestamptz,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused', 'incomplete')),
  verified_by uuid REFERENCES administrators(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, attendance_date),
  CHECK (time_out IS NULL OR time_in IS NULL OR time_out >= time_in)
);
CREATE INDEX IF NOT EXISTS attendance_date_status_idx ON attendance_records (attendance_date, status);
CREATE INDEX IF NOT EXISTS attendance_incomplete_idx ON attendance_records (attendance_date) WHERE time_in IS NOT NULL AND time_out IS NULL;

CREATE TABLE IF NOT EXISTS attendance_scan_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_record_id uuid REFERENCES attendance_records(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  scanner_account_id uuid REFERENCES administrators(id) ON DELETE SET NULL,
  action text CHECK (action IN ('TIME-IN','TIME-OUT')),
  result_status text NOT NULL DEFAULT 'SUCCESS',
  scanned_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attendance_record_id, action)
);
ALTER TABLE attendance_scan_events ALTER COLUMN attendance_record_id DROP NOT NULL;
ALTER TABLE attendance_scan_events ALTER COLUMN action DROP NOT NULL;
ALTER TABLE attendance_scan_events ADD COLUMN IF NOT EXISTS student_id uuid REFERENCES students(id) ON DELETE SET NULL;
ALTER TABLE attendance_scan_events ADD COLUMN IF NOT EXISTS result_status text NOT NULL DEFAULT 'SUCCESS';
ALTER TABLE attendance_scan_events ALTER COLUMN scanner_account_id DROP NOT NULL;
CREATE INDEX IF NOT EXISTS attendance_scan_events_scanner_day_idx ON attendance_scan_events (scanner_account_id, scanned_at DESC);

CREATE TABLE IF NOT EXISTS sms_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  guardian_id uuid REFERENCES guardians(id) ON DELETE SET NULL,
  notification_type text NOT NULL,
  message_status text NOT NULL CHECK (message_status IN ('queued', 'sent', 'delivered', 'failed', 'pending')),
  provider_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sms_history_created_idx ON sms_history (created_at DESC);
CREATE INDEX IF NOT EXISTS sms_history_student_idx ON sms_history (student_id, created_at DESC);
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS attendance_record_id uuid REFERENCES attendance_records(id) ON DELETE SET NULL;
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS recipient_phone text;
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS message text;
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS provider_name text;
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS provider_message_id text;
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS error_message text;
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS sent_at timestamptz;
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS retry_allowed boolean NOT NULL DEFAULT true;
ALTER TABLE sms_history ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 0;
ALTER TABLE sms_history DROP CONSTRAINT IF EXISTS sms_history_message_status_check;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='sms_history_status_check' AND conrelid='sms_history'::regclass) THEN
    ALTER TABLE sms_history ADD CONSTRAINT sms_history_status_check
      CHECK (message_status IN ('queued','pending','sending','sent','delivered','failed','skipped'));
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS sms_history_attendance_event_idx
  ON sms_history (attendance_record_id, notification_type) WHERE attendance_record_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS sms_history_status_created_idx ON sms_history (message_status, created_at DESC);

CREATE TABLE IF NOT EXISTS student_id_counters (
  school_year_id uuid PRIMARY KEY REFERENCES school_years(id) ON DELETE CASCADE,
  next_number integer NOT NULL DEFAULT 1 CHECK (next_number > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  sid varchar NOT NULL PRIMARY KEY,
  sess json NOT NULL,
  expire timestamp(6) NOT NULL
);
CREATE INDEX IF NOT EXISTS user_sessions_expire_idx ON user_sessions (expire);

CREATE OR REPLACE FUNCTION alci_set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['administrators','school_settings','school_years','grade_levels','sections','guardians','students','attendance_records','sms_history'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = table_name || '_set_updated_at' AND NOT tgisinternal) THEN
      EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION alci_set_updated_at()', table_name || '_set_updated_at', table_name);
    END IF;
  END LOOP;
END $$;
`;
