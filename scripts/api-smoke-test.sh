#!/usr/bin/env bash
# Smoke test for the Prewise request-workflow API.
# Requires the dev server running on http://localhost:3000
# (run `npm run dev` in another terminal first).
# Exits non-zero on the first unexpected result.
set -euo pipefail

BASE="${BASE:-http://localhost:3000}"
CREATOR=(-H "x-user-role: creator")
REVIEWER=(-H "x-user-role: reviewer")

step() { echo "== $1"; }
expect() { # expect <label> <expected-status> <actual-status>
  if [ "$2" != "$3" ]; then echo "FAIL: $1 — expected HTTP $2, got $3"; exit 1; fi
  echo "ok: $1 (HTTP $3)"
}

step "1. list starts empty"
code=$(curl -s -o /tmp/pw-list.json -w "%{http_code}" "$BASE/api/requests")
expect "GET /api/requests" 200 "$code"
grep -q '"requests":\[\]' /tmp/pw-list.json

step "2. create without role header -> 401"
code=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/requests" \
  -H "Content-Type: application/json" -d '{"title":"X","description":"Y"}')
expect "POST without role" 401 "$code"

step "3. create as reviewer -> 403"
code=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/requests" \
  -H "Content-Type: application/json" "${REVIEWER[@]}" -d '{"title":"X","description":"Y"}')
expect "POST as reviewer" 403 "$code"

step "4. create with missing title -> 400 validation"
code=$(curl -s -o /tmp/pw-400.json -w "%{http_code}" -X POST "$BASE/api/requests" \
  -H "Content-Type: application/json" "${CREATOR[@]}" -d '{"description":"No title"}')
expect "POST missing title" 400 "$code"
grep -q "VALIDATION_ERROR" /tmp/pw-400.json

step "5. create as creator -> 201 Draft"
code=$(curl -s -o /tmp/pw-created.json -w "%{http_code}" -X POST "$BASE/api/requests" \
  -H "Content-Type: application/json" "${CREATOR[@]}" \
  -d '{"title":"Laptop replacement","description":"Replace the design team laptop."}')
expect "POST as creator" 201 "$code"
ID=$(python3 -c "import json; print(json.load(open('/tmp/pw-created.json'))['request']['id'])")
grep -q '"status":"Draft"' /tmp/pw-created.json
echo "created id: $ID"

step "6. get one -> 200; get missing -> 404"
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/requests/$ID")
expect "GET /api/requests/:id" 200 "$code"
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/requests/does-not-exist")
expect "GET missing id" 404 "$code"

step "7. Draft -> Approved as creator -> 403 (wrong role)"
code=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID" \
  -H "Content-Type: application/json" "${CREATOR[@]}" -d '{"status":"Approved"}')
expect "Draft->Approved as creator" 403 "$code"

step "8. Draft -> Approved as reviewer -> 400 (invalid transition)"
code=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID" \
  -H "Content-Type: application/json" "${REVIEWER[@]}" -d '{"status":"Approved"}')
expect "Draft->Approved as reviewer" 400 "$code"

step "9. Draft -> Submitted as reviewer -> 403; as creator -> 200"
code=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID" \
  -H "Content-Type: application/json" "${REVIEWER[@]}" -d '{"status":"Submitted"}')
expect "Draft->Submitted as reviewer" 403 "$code"
code=$(curl -s -o /tmp/pw-sub.json -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID" \
  -H "Content-Type: application/json" "${CREATOR[@]}" -d '{"status":"Submitted"}')
expect "Draft->Submitted as creator" 200 "$code"
grep -q '"status":"Submitted"' /tmp/pw-sub.json

step "10. Submitted -> Approved as creator -> 403; as reviewer -> 200"
code=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID" \
  -H "Content-Type: application/json" "${CREATOR[@]}" -d '{"status":"Approved"}')
expect "Submitted->Approved as creator" 403 "$code"
code=$(curl -s -o /tmp/pw-appr.json -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID" \
  -H "Content-Type: application/json" "${REVIEWER[@]}" -d '{"status":"Approved"}')
expect "Submitted->Approved as reviewer" 200 "$code"
grep -q '"status":"Approved"' /tmp/pw-appr.json

step "11. Approved -> Cancelled -> 400 (terminal)"
code=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID" \
  -H "Content-Type: application/json" "${CREATOR[@]}" -d '{"status":"Cancelled"}')
expect "Approved->Cancelled" 400 "$code"

step "12. invalid status value -> 400 validation"
code=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID" \
  -H "Content-Type: application/json" "${CREATOR[@]}" -d '{"status":"Done"}')
expect "PATCH invalid status" 400 "$code"

step "13. cancel flow: create + submit + cancel as creator -> 200"
code=$(curl -s -o /tmp/pw-c2.json -w "%{http_code}" -X POST "$BASE/api/requests" \
  -H "Content-Type: application/json" "${CREATOR[@]}" \
  -d '{"title":"Cancel me","description":"Will be cancelled after submit."}')
expect "POST second request" 201 "$code"
ID2=$(python3 -c "import json; print(json.load(open('/tmp/pw-c2.json'))['request']['id'])")
curl -s -o /dev/null -X PATCH "$BASE/api/requests/$ID2" \
  -H "Content-Type: application/json" "${CREATOR[@]}" -d '{"status":"Submitted"}'
code=$(curl -s -o /tmp/pw-cx.json -w "%{http_code}" -X PATCH "$BASE/api/requests/$ID2" \
  -H "Content-Type: application/json" "${CREATOR[@]}" -d '{"status":"Cancelled"}')
expect "Submitted->Cancelled as creator" 200 "$code"
grep -q '"status":"Cancelled"' /tmp/pw-cx.json

step "14. list with ?status= filter"
code=$(curl -s -o /tmp/pw-f.json -w "%{http_code}" "$BASE/api/requests?status=Approved")
expect "GET ?status=Approved" 200 "$code"
python3 -c "
import json
rs = json.load(open('/tmp/pw-f.json'))['requests']
assert len(rs) == 1 and rs[0]['status'] == 'Approved', rs
print('filter ok: 1 Approved request')"

echo
echo "ALL API SMOKE TESTS PASSED"
