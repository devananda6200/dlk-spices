"""Test migrations in a disposable PostgreSQL cluster, never a hosted database.

Default: normal local server and real RLS tests (requires local Unix sockets).
--logic-only: standalone backend for schema/write tests; it bypasses PostgreSQL
permissions and deliberately does NOT claim to test RLS.
"""
import argparse
import pathlib
import re
import shutil
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--logic-only", action="store_true")
args = parser.parse_args()
root = pathlib.Path(__file__).resolve().parent.parent
required = ["initdb", "postgres"] + ([] if args.logic_only else ["pg_ctl", "psql"])
if any(not shutil.which(tool) for tool in required):
    raise SystemExit("Install local PostgreSQL tools to run database tests.")

bootstrap = """
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
$$;
grant usage on schema auth, public to anon, authenticated, service_role;
-- Minimal Storage metadata harness; real bucket limits and HTTP uploads require hosted integration.
create schema storage;
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text not null, name text not null);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;
"""

def read_test(name):
    source = (root / "supabase/tests" / name).read_text()
    return re.sub(r"^\\ir ([a-z_]+\.sql)$", lambda match: read_test(match.group(1)), source, flags=re.MULTILINE)

sql = bootstrap
for migration in sorted((root / "supabase/migrations").glob("*.sql")):
    sql += "\n" + migration.read_text()
sql += "\n" + read_test("catalogue_logic.sql" if args.logic_only else "catalogue_security.sql")
marker = "DATABASE_LOGIC_TESTS_PASSED" if args.logic_only else "DATABASE_SECURITY_TESTS_PASSED"

with tempfile.TemporaryDirectory(prefix="dlk-catalogue-tests-") as directory:
    data = pathlib.Path(directory) / "data"
    subprocess.run(["initdb", "-D", str(data), "-U", "postgres", "-A", "trust", "--no-locale", "-E", "UTF8"], check=True, capture_output=True)
    if args.logic_only:
        sql = "\n".join(line for line in sql.splitlines() if line.strip()) + "\n\n"
        result = subprocess.run(["postgres", "--single", "-D", str(data), "-c", "log_min_error_statement=panic", "-j", "postgres"], input=sql, text=True, capture_output=True)
    else:
        log = pathlib.Path(directory) / "server.log"
        started = subprocess.run(["pg_ctl", "-D", str(data), "-o", f"-k {directory} -h '' -p 55439", "-l", str(log), "-w", "-t", "10", "start"], capture_output=True, text=True)
        if started.returncode:
            raise SystemExit("Local PostgreSQL could not start:\n" + log.read_text() + "\nUse test:db:logic for write tests in socket-restricted sandboxes.")
        try:
            result = subprocess.run(["psql", "-h", directory, "-p", "55439", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], input=sql, text=True, capture_output=True)
        finally:
            subprocess.run(["pg_ctl", "-D", str(data), "-m", "immediate", "-w", "stop"], capture_output=True, check=True)
    output = result.stdout + result.stderr
    if result.returncode or re.search(r"\b(?:ERROR|FATAL|PANIC):", output) or marker not in result.stdout:
        print(output[-20000:])
        raise SystemExit(1)
    print("Database schema and write-logic tests passed." if args.logic_only else "Database security integration tests passed, including real RLS enforcement.")
