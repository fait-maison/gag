package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Session is one block of time spent on the roadmap.
type Session struct {
	ID      string `json:"id"`
	Date    string `json:"date"` // YYYY-MM-DD, local time
	Minutes int    `json:"minutes"`
	Phase   int    `json:"phase"` // 0 = general, 1..6 = roadmap phase
	Notes   string `json:"notes"`
}

// Timer is a running stopwatch, kept server-side so it survives reloads and works across devices.
type Timer struct {
	StartedAt time.Time `json:"startedAt"`
	Phase     int       `json:"phase"`
}

// State is everything the tracker saves. The roadmap itself (phases, lessons, parts) lives in the
// front end; the state only references lesson and part IDs.
type State struct {
	Lessons  map[string]bool `json:"lessons"`
	Shopping map[string]bool `json:"shopping"`
	Sessions []Session       `json:"sessions"`
	Timer    *Timer          `json:"timer"`
}

var errNotFound = errors.New("not found")

// Store keeps the state in memory and writes it to one JSON file after every change.
type Store struct {
	mu    sync.Mutex
	path  string
	state State
}

func OpenStore(dir string) (*Store, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	s := &Store{path: filepath.Join(dir, "state.json")}
	data, err := os.ReadFile(s.path)
	switch {
	case errors.Is(err, os.ErrNotExist):
	case err != nil:
		return nil, err
	default:
		if err := json.Unmarshal(data, &s.state); err != nil {
			return nil, fmt.Errorf("parse %s: %w", s.path, err)
		}
	}
	s.normalize()
	return s, nil
}

func (s *Store) normalize() {
	if s.state.Lessons == nil {
		s.state.Lessons = map[string]bool{}
	}
	if s.state.Shopping == nil {
		s.state.Shopping = map[string]bool{}
	}
	if s.state.Sessions == nil {
		s.state.Sessions = []Session{}
	}
}

// Snapshot returns a deep copy of the state, safe to encode outside the lock.
func (s *Store) Snapshot() State {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.copyLocked()
}

func (s *Store) copyLocked() State {
	c := State{
		Lessons:  make(map[string]bool, len(s.state.Lessons)),
		Shopping: make(map[string]bool, len(s.state.Shopping)),
		Sessions: append([]Session{}, s.state.Sessions...),
	}
	for k, v := range s.state.Lessons {
		c.Lessons[k] = v
	}
	for k, v := range s.state.Shopping {
		c.Shopping[k] = v
	}
	if s.state.Timer != nil {
		t := *s.state.Timer
		c.Timer = &t
	}
	return c
}

// Update applies fn to the state and saves it. If fn or the save fails, the state is left as it was.
func (s *Store) Update(fn func(*State) error) (State, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	before := s.copyLocked()
	if err := fn(&s.state); err != nil {
		s.state = before
		return State{}, err
	}
	if err := s.saveLocked(); err != nil {
		s.state = before
		return State{}, err
	}
	return s.copyLocked(), nil
}

// saveLocked writes to a temporary file and renames it, so a crash never leaves a half-written file.
func (s *Store) saveLocked() error {
	data, err := json.MarshalIndent(s.state, "", "  ")
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(s.path), ".state-*.json")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), s.path)
}

func newID() string {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}
