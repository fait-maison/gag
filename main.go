// GAG (goutte-à-goutte): a small tracker for the electronics roadmap that ends with an automated balcony
// watering system. One Go binary serves the page and a JSON API, and saves everything to
// $DATA_DIR/state.json. It has no login of its own: deploy it behind an authenticating proxy.
package main

import (
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"math"
	"mime"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"
	_ "time/tzdata" // the distroless image has no zoneinfo
	"unicode/utf8"
)

//go:embed web
var webFS embed.FS

const (
	maxPhase    = 6
	maxNotes    = 2000
	maxMinutes  = 24 * 60
	maxBodySize = 16 << 10
)

var (
	idPattern   = regexp.MustCompile(`^[a-z0-9-]{1,64}$`)
	datePattern = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)
)

type server struct {
	store *Store
	loc   *time.Location
	now   func() time.Time
}

func main() {
	dataDir := envOr("DATA_DIR", "./data")
	addr := envOr("LISTEN_ADDR", ":8080")
	loc, err := time.LoadLocation(envOr("TZ", "Europe/Paris"))
	if err != nil {
		log.Fatalf("timezone: %v", err)
	}
	store, err := OpenStore(dataDir)
	if err != nil {
		log.Fatalf("open store: %v", err)
	}
	srv := &server{store: store, loc: loc, now: time.Now}
	log.Printf("gag listening on %s, data in %s", addr, dataDir)
	hs := &http.Server{
		Addr:              addr,
		Handler:           srv.routes(),
		ReadHeaderTimeout: 10 * time.Second,
	}
	log.Fatal(hs.ListenAndServe())
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	static, err := fs.Sub(webFS, "web")
	if err != nil {
		panic(err)
	}
	mux.Handle("GET /", noCache(http.FileServerFS(static)))
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})
	mux.HandleFunc("GET /api/state", s.getState)
	mux.HandleFunc("PUT /api/lessons/{id}", s.setFlag(func(st *State) map[string]bool { return st.Lessons }))
	mux.HandleFunc("PUT /api/shopping/{id}", s.setFlag(func(st *State) map[string]bool { return st.Shopping }))
	mux.HandleFunc("POST /api/sessions", s.addSession)
	mux.HandleFunc("DELETE /api/sessions/{id}", s.deleteSession)
	mux.HandleFunc("POST /api/timer/start", s.startTimer)
	mux.HandleFunc("POST /api/timer/stop", s.stopTimer)
	mux.HandleFunc("DELETE /api/timer", s.cancelTimer)
	return securityHeaders(mux)
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "same-origin")
		h.Set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'")
		next.ServeHTTP(w, r)
	})
}

// noCache makes browsers revalidate the page and its scripts, so a new release shows up at once.
func noCache(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		next.ServeHTTP(w, r)
	})
}

func (s *server) getState(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, s.store.Snapshot())
}

func (s *server) setFlag(pick func(*State) map[string]bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		if !idPattern.MatchString(id) {
			httpError(w, http.StatusBadRequest, "invalid id")
			return
		}
		var body struct {
			Done bool `json:"done"`
		}
		if !readJSON(w, r, &body) {
			return
		}
		s.respond(w, func(st *State) error {
			m := pick(st)
			if body.Done {
				m[id] = true
			} else {
				delete(m, id)
			}
			return nil
		})
	}
}

type sessionInput struct {
	Date    string `json:"date"`
	Minutes int    `json:"minutes"`
	Phase   int    `json:"phase"`
	Notes   string `json:"notes"`
}

func (in *sessionInput) validate() error {
	if !datePattern.MatchString(in.Date) {
		return errors.New("date must be YYYY-MM-DD")
	}
	if _, err := time.Parse(time.DateOnly, in.Date); err != nil {
		return errors.New("invalid date")
	}
	if in.Minutes < 1 || in.Minutes > maxMinutes {
		return fmt.Errorf("minutes must be between 1 and %d", maxMinutes)
	}
	if err := validatePhase(in.Phase); err != nil {
		return err
	}
	in.Notes = strings.TrimSpace(in.Notes)
	if utf8.RuneCountInString(in.Notes) > maxNotes {
		return fmt.Errorf("notes are limited to %d characters", maxNotes)
	}
	return nil
}

func validatePhase(p int) error {
	if p < 0 || p > maxPhase {
		return fmt.Errorf("phase must be between 0 and %d", maxPhase)
	}
	return nil
}

func (s *server) addSession(w http.ResponseWriter, r *http.Request) {
	var in sessionInput
	if !readJSON(w, r, &in) {
		return
	}
	if err := in.validate(); err != nil {
		httpError(w, http.StatusBadRequest, err.Error())
		return
	}
	s.respond(w, func(st *State) error {
		st.Sessions = append(st.Sessions, Session{ID: newID(), Date: in.Date, Minutes: in.Minutes, Phase: in.Phase, Notes: in.Notes})
		return nil
	})
}

func (s *server) deleteSession(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	s.respond(w, func(st *State) error {
		for i, sess := range st.Sessions {
			if sess.ID == id {
				st.Sessions = append(st.Sessions[:i], st.Sessions[i+1:]...)
				return nil
			}
		}
		return errNotFound
	})
}

func (s *server) startTimer(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Phase int `json:"phase"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	if err := validatePhase(body.Phase); err != nil {
		httpError(w, http.StatusBadRequest, err.Error())
		return
	}
	s.respond(w, func(st *State) error {
		if st.Timer != nil {
			return conflict("a timer is already running")
		}
		st.Timer = &Timer{StartedAt: s.now().UTC().Truncate(time.Second), Phase: body.Phase}
		return nil
	})
}

// stopTimer turns the running timer into a session, dated on the day it started.
func (s *server) stopTimer(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Phase *int   `json:"phase"`
		Notes string `json:"notes"`
	}
	if !readJSON(w, r, &body) {
		return
	}
	s.respond(w, func(st *State) error {
		if st.Timer == nil {
			return conflict("no timer is running")
		}
		phase := st.Timer.Phase
		if body.Phase != nil {
			phase = *body.Phase
		}
		minutes := int(math.Round(s.now().Sub(st.Timer.StartedAt).Minutes()))
		in := sessionInput{
			Date:    st.Timer.StartedAt.In(s.loc).Format(time.DateOnly),
			Minutes: min(max(minutes, 1), maxMinutes),
			Phase:   phase,
			Notes:   body.Notes,
		}
		if err := in.validate(); err != nil {
			return badRequest(err.Error())
		}
		st.Sessions = append(st.Sessions, Session{ID: newID(), Date: in.Date, Minutes: in.Minutes, Phase: in.Phase, Notes: in.Notes})
		st.Timer = nil
		return nil
	})
}

func (s *server) cancelTimer(w http.ResponseWriter, r *http.Request) {
	s.respond(w, func(st *State) error {
		st.Timer = nil
		return nil
	})
}

// respond runs an update and writes either the new state or the error.
func (s *server) respond(w http.ResponseWriter, fn func(*State) error) {
	st, err := s.store.Update(fn)
	var he httpErr
	switch {
	case err == nil:
		writeJSON(w, http.StatusOK, st)
	case errors.Is(err, errNotFound):
		httpError(w, http.StatusNotFound, "not found")
	case errors.As(err, &he):
		httpError(w, he.status, he.msg)
	default:
		log.Printf("update failed: %v", err)
		httpError(w, http.StatusInternalServerError, "could not save")
	}
}

type httpErr struct {
	status int
	msg    string
}

func (e httpErr) Error() string { return e.msg }

func conflict(msg string) error   { return httpErr{http.StatusConflict, msg} }
func badRequest(msg string) error { return httpErr{http.StatusBadRequest, msg} }

// readJSON requires a JSON content type: browsers can't send that cross-site without a CORS
// preflight, which this server never grants.
func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	ct, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if ct != "application/json" {
		httpError(w, http.StatusUnsupportedMediaType, "expected application/json")
		return false
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodySize))
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		httpError(w, http.StatusBadRequest, "invalid JSON body")
		return false
	}
	return true
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func httpError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
