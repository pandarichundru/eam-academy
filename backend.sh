set -eu
docker run -d --name db -e POSTGRES_PASSWORD=localtest postgres:16
until docker exec db pg_isready -U postgres; do sleep 1; done
docker exec db psql -U postgres -c 'CREATE ROLE learner NOLOGIN; CREATE TABLE learner_profiles(profile_id text PRIMARY KEY,state jsonb,updated_at timestamptz); GRANT SELECT, INSERT, UPDATE ON learner_profiles TO learner;'
docker run -d --link db -p 127.0.0.1:3000:3000 -e PGRST_DB_URI=postgres://postgres:localtest@db:5432/postgres -e PGRST_DB_ANON_ROLE=learner postgrest/postgrest:v12.2.3
curl --retry-connrefused --retry 8 -fsS http://127.0.0.1:3000/learner_profiles
