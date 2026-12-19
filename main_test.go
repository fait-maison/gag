package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

type testEnv struct {
	t   *testing.T
	dir string
	srv *server
	h   http.Handler
	now time.Time
}

func newEnv(t *testing.T) *testEnv {
	t.Helper()
	dir := t.TempDir()
	return openEnv(t, dir)
}

func openEnv(t *testing.T, dir string) *testEnv {
	t.Helper()
	store, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	loc, _ := time.LoadLocation("Europe/Paris")
	e := &testEnv{t: t, dir: dir, now: time.Date(2026, 12, 21, 22, 30, 0, 0, time.UTC)}
	e.srv = &server{store: store, loc: loc, now: func() time.Time { return e.now }}
	e.h = e.srv.routes()
	return e
}

func (e *testEnv) do(method, path, body string) (*httptest.ResponseRecorder, State) {
	e.t.Helper()
	var req *http.Request
	if body == "" {
		req = httptest.NewRequest(method, path, nil)
	} else {
		req = httptest.NewRequest(method, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
	}
	rec := httptest.NewRecorder()
	e.h.ServeHTTP(rec, req)
	var st State
	if rec.Code == http.StatusOK && strings.HasPrefix(path, "/api/") {
		if err := json.Unmarshal(rec.Body.Bytes(), &st); err != nil {
			e.t.Fatalf("%s %s: decode: %v", method, path, err)
		}
	}
	return rec, st
}

func (e *testEnv) mustOK(method, path, body string) State {
	e.t.Helper()
	rec, st := e.do(method, path, body)
	if rec.Code != http.StatusOK {
		e.t.Fatalf("%s %s: got %d %s", method, path, rec.Code, rec.Body)
	}
	return st
}

func TestEmptyState(t *testing.T) {
	e := newEnv(t)
	st := e.mustOK("GET", "/api/state", "")
	if len(st.Sessions) != 0 || len(st.Lessons) != 0 || st.Timer != nil {
		t.Fatalf("unexpected state: %+v", st)
	}
}

func TestLessonsPersist(t *testing.T) {
	e := newEnv(t)
	e.mustOK("PUT", "/api/lessons/p1-ohm", `{"done":true}`)
	e.mustOK("PUT", "/api/shopping/multimeter", `{"done":true}`)

	reopened := openEnv(t, e.dir)
	st := reopened.mustOK("GET", "/api/state", "")
	if !st.Lessons["p1-ohm"] || !st.Shopping["multimeter"] {
		t.Fatalf("state not persisted: %+v", st)
	}

	st = reopened.mustOK("PUT", "/api/lessons/p1-ohm", `{"done":false}`)
	if _, ok := st.Lessons["p1-ohm"]; ok {
		t.Fatal("unchecking should remove the lesson")
	}
}

func TestSessionsAddDelete(t *testing.T) {
	e := newEnv(t)
	st := e.mustOK("POST", "/api/sessions", `{"date":"2026-12-22","minutes":90,"phase":1,"notes":" LED lesson "}`)
	if len(st.Sessions) != 1 || st.Sessions[0].Notes != "LED lesson" || st.Sessions[0].ID == "" {
		t.Fatalf("bad session: %+v", st.Sessions)
	}
	st = e.mustOK("DELETE", "/api/sessions/"+st.Sessions[0].ID, "")
	if len(st.Sessions) != 0 {
		t.Fatal("session not deleted")
	}
	if rec, _ := e.do("DELETE", "/api/sessions/nope", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("delete unknown: got %d", rec.Code)
	}
}

func TestValidation(t *testing.T) {
	e := newEnv(t)
	cases := []struct{ method, path, body string }{
		{"POST", "/api/sessions", `{"date":"2026-13-40","minutes":30,"phase":1}`},
		{"POST", "/api/sessions", `{"date":"2026-12-22","minutes":0,"phase":1}`},
		{"POST", "/api/sessions", `{"date":"2026-12-22","minutes":30,"phase":9}`},
		{"POST", "/api/sessions", `{"date":"2026-12-22","minutes":30,"phase":1,"extra":1}`},
		{"POST", "/api/sessions", `{"date":"2026-12-22","minutes":30,"phase":1,"notes":"` + strings.Repeat("x", maxNotes+1) + `"}`},
		{"PUT", "/api/lessons/Bad_ID", `{"done":true}`},
		{"POST", "/api/timer/start", `{"phase":-1}`},
	}
	for _, c := range cases {
		if rec, _ := e.do(c.method, c.path, c.body); rec.Code != http.StatusBadRequest {
			t.Errorf("%s %s %.40s: got %d, want 400", c.method, c.path, c.body, rec.Code)
		}
	}
	// A form post (no JSON content type) is refused: blocks cross-site requests.
	req := httptest.NewRequest("PUT", "/api/lessons/p1-ohm", strings.NewReader(`{"done":true}`))
	req.Header.Set("Content-Type", "text/plain")
	rec := httptest.NewRecorder()
	e.h.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnsupportedMediaType {
		t.Fatalf("text/plain: got %d", rec.Code)
	}
	if st := e.mustOK("GET", "/api/state", ""); len(st.Sessions) != 0 || len(st.Lessons) != 0 {
		t.Fatalf("rejected requests changed the state: %+v", st)
	}
}

func TestTimer(t *testing.T) {
	e := newEnv(t)
	st := e.mustOK("POST", "/api/timer/start", `{"phase":2}`)
	if st.Timer == nil || st.Timer.Phase != 2 {
		t.Fatalf("timer not started: %+v", st.Timer)
	}
	if rec, _ := e.do("POST", "/api/timer/start", `{"phase":2}`); rec.Code != http.StatusConflict {
		t.Fatalf("second start: got %d", rec.Code)
	}

	// Started 22:30 UTC on Dec 21 = 23:30 in Paris; stopped 50 min later, past midnight.
	e.now = e.now.Add(50*time.Minute + 20*time.Second)
	st = e.mustOK("POST", "/api/timer/stop", `{"notes":"PWM fade"}`)
	if st.Timer != nil || len(st.Sessions) != 1 {
		t.Fatalf("timer not stopped: %+v", st)
	}
	s := st.Sessions[0]
	if s.Minutes != 50 || s.Phase != 2 || s.Date != "2026-12-21" || s.Notes != "PWM fade" {
		t.Fatalf("bad session from timer: %+v", s)
	}
	if rec, _ := e.do("POST", "/api/timer/stop", `{}`); rec.Code != http.StatusConflict {
		t.Fatalf("stop without timer: got %d", rec.Code)
	}

	// Phase override on stop, very short run rounds up to 1 minute, cancel discards.
	e.mustOK("POST", "/api/timer/start", `{"phase":1}`)
	e.now = e.now.Add(10 * time.Second)
	st = e.mustOK("POST", "/api/timer/stop", `{"phase":3}`)
	if s := st.Sessions[1]; s.Minutes != 1 || s.Phase != 3 {
		t.Fatalf("bad short session: %+v", s)
	}
	e.mustOK("POST", "/api/timer/start", `{"phase":1}`)
	st = e.mustOK("DELETE", "/api/timer", "")
	if st.Timer != nil || len(st.Sessions) != 2 {
		t.Fatalf("cancel: %+v", st)
	}
}

func TestStaticAndHealth(t *testing.T) {
	e := newEnv(t)
	for _, p := range []string{"/", "/app.js", "/roadmap.js", "/style.css", "/healthz"} {
		rec, _ := e.do("GET", p, "")
		if rec.Code != http.StatusOK {
			t.Errorf("GET %s: %d", p, rec.Code)
		}
	}
	rec, _ := e.do("GET", "/", "")
	if rec.Header().Get("Content-Security-Policy") == "" {
		t.Error("missing CSP header")
	}
}
