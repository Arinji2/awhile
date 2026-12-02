package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/joho/godotenv"
	_ "modernc.org/sqlite"
)

const schema = `
CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  invite_token_hash TEXT NOT NULL UNIQUE,
  host_client_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('waiting', 'running', 'finished')),
  rules_json TEXT NOT NULL,
  started_at INTEGER,
  ends_at INTEGER,
  version INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS participants (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  left_at INTEGER,
  PRIMARY KEY(room_id, client_id)
);
CREATE TABLE IF NOT EXISTS room_events (
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(room_id, sequence)
);
`

type Rules struct {
	PlannedMs      int64  `json:"plannedMs"`
	ExtensionMs    int64  `json:"extensionMs"`
	ExtensionLevel string `json:"extensionLevel"`
	Protocol       int    `json:"protocol"`
}

type Room struct {
	ID               string          `json:"id"`
	Status           string          `json:"status"`
	Rules            json.RawMessage `json:"rules"`
	StartedAt        *int64          `json:"startedAt"`
	EndsAt           *int64          `json:"endsAt"`
	Version          int64           `json:"version"`
	ParticipantCount int             `json:"participantCount"`
	ServerNow        int64           `json:"serverNow"`
}

type Event struct {
	Sequence  int64           `json:"sequence"`
	Type      string          `json:"type"`
	Payload   json.RawMessage `json:"payload"`
	CreatedAt int64           `json:"createdAt"`
}

type Store struct{ db *sql.DB }

func OpenStore(path string) (*Store, error) {
	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	if _, err = db.Exec(`PRAGMA foreign_keys = ON;` + schema); err != nil {
		db.Close()
		return nil, err
	}
	return &Store{db: db}, nil
}

func (s *Store) Close() error { return s.db.Close() }

func tokenHash(token string) string {
	h := sha256.Sum256([]byte(token))
	return hex.EncodeToString(h[:])
}

func randomToken(bytes int) (string, error) {
	b := make([]byte, bytes)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func nowMs() int64 { return time.Now().UnixMilli() }

func (s *Store) CreateRoom(ctx context.Context, host string, rules Rules) (string, Room, error) {
	if host == "" || rules.PlannedMs <= 0 {
		return "", Room{}, errors.New("host and positive plannedMs are required")
	}
	if rules.Protocol == 0 {
		rules.Protocol = 1
	}
	rulesJSON, err := json.Marshal(rules)
	if err != nil {
		return "", Room{}, err
	}
	id, err := randomToken(12)
	if err != nil {
		return "", Room{}, err
	}
	token, err := randomToken(24)
	if err != nil {
		return "", Room{}, err
	}
	now := nowMs()
	_, err = s.db.ExecContext(ctx, `INSERT INTO rooms(id, invite_token_hash, host_client_id, status, rules_json, created_at, updated_at) VALUES(?, ?, ?, 'waiting', ?, ?, ?)`, id, tokenHash(token), host, rulesJSON, now, now)
	if err != nil {
		return "", Room{}, err
	}
	if err = s.join(ctx, id, host, now); err != nil {
		return "", Room{}, err
	}
	room, err := s.roomByID(ctx, id)
	if err != nil {
		return "", Room{}, err
	}
	return token, room, nil
}

func (s *Store) JoinRoom(ctx context.Context, token, client string) (Room, error) {
	if client == "" {
		return Room{}, errors.New("clientId is required")
	}
	var id string
	if err := s.db.QueryRowContext(ctx, `SELECT id FROM rooms WHERE invite_token_hash = ?`, tokenHash(token)).Scan(&id); err != nil {
		return Room{}, err
	}
	if err := s.join(ctx, id, client, nowMs()); err != nil {
		return Room{}, err
	}
	return s.roomByID(ctx, id)
}

func (s *Store) join(ctx context.Context, roomID, client string, now int64) error {
	_, err := s.db.ExecContext(ctx, `INSERT INTO participants(room_id, client_id, joined_at, last_seen_at) VALUES(?, ?, ?, ?) ON CONFLICT(room_id, client_id) DO UPDATE SET last_seen_at=excluded.last_seen_at, left_at=NULL`, roomID, client, now, now)
	return err
}

func (s *Store) roomByToken(ctx context.Context, token string) (Room, error) {
	var id string
	if err := s.db.QueryRowContext(ctx, `SELECT id FROM rooms WHERE invite_token_hash=?`, tokenHash(token)).Scan(&id); err != nil {
		return Room{}, err
	}
	return s.roomByID(ctx, id)
}

func (s *Store) roomByID(ctx context.Context, id string) (Room, error) {
	var r Room
	var rules string
	var started, ends sql.NullInt64
	err := s.db.QueryRowContext(ctx, `SELECT id,status,rules_json,started_at,ends_at,version,(SELECT COUNT(*) FROM participants WHERE room_id=? AND left_at IS NULL) FROM rooms WHERE id=?`, id, id).Scan(&r.ID, &r.Status, &rules, &started, &ends, &r.Version, &r.ParticipantCount)
	if err != nil {
		return Room{}, err
	}
	r.Rules = json.RawMessage(rules)
	if started.Valid {
		r.StartedAt = &started.Int64
	}
	if ends.Valid {
		r.EndsAt = &ends.Int64
	}
	r.ServerNow = nowMs()
	return r, nil
}

func (s *Store) StartRoom(ctx context.Context, token, client string) (Room, error) {
	room, err := s.roomByToken(ctx, token)
	if err != nil {
		return Room{}, err
	}
	var host string
	var rulesJSON string
	if err = s.db.QueryRowContext(ctx, `SELECT host_client_id,rules_json FROM rooms WHERE id=?`, room.ID).Scan(&host, &rulesJSON); err != nil {
		return Room{}, err
	}
	if host != client {
		return Room{}, errors.New("only the host can start the room")
	}
	var rules Rules
	if err = json.Unmarshal([]byte(rulesJSON), &rules); err != nil {
		return Room{}, err
	}
	started := nowMs()
	ends := started + rules.PlannedMs + rules.ExtensionMs
	result, err := s.db.ExecContext(ctx, `UPDATE rooms SET status='running', started_at=?, ends_at=?, version=version+1, updated_at=? WHERE id=? AND status='waiting'`, started, ends, started, room.ID)
	if err != nil {
		return Room{}, err
	}
	if n, _ := result.RowsAffected(); n != 1 {
		return s.roomByID(ctx, room.ID)
	}
	_, err = s.appendEvent(ctx, room.ID, "started", map[string]any{"startedAt": started, "endsAt": ends, "rules": rules})
	if err != nil {
		return Room{}, err
	}
	return s.roomByID(ctx, room.ID)
}

func (s *Store) Events(ctx context.Context, token string, after int64) ([]Event, error) {
	room, err := s.roomByToken(ctx, token)
	if err != nil {
		return nil, err
	}
	rows, err := s.db.QueryContext(ctx, `SELECT sequence,event_type,payload_json,created_at FROM room_events WHERE room_id=? AND sequence>? ORDER BY sequence LIMIT 100`, room.ID, after)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var events []Event
	for rows.Next() {
		var e Event
		var payload string
		if err = rows.Scan(&e.Sequence, &e.Type, &payload, &e.CreatedAt); err != nil {
			return nil, err
		}
		e.Payload = json.RawMessage(payload)
		events = append(events, e)
	}
	return events, rows.Err()
}

func (s *Store) appendEvent(ctx context.Context, roomID, typ string, payload any) (int64, error) {
	b, err := json.Marshal(payload)
	if err != nil {
		return 0, err
	}
	var seq int64
	if err = s.db.QueryRowContext(ctx, `SELECT COALESCE(MAX(sequence),0)+1 FROM room_events WHERE room_id=?`, roomID).Scan(&seq); err != nil {
		return 0, err
	}
	_, err = s.db.ExecContext(ctx, `INSERT INTO room_events(room_id,sequence,event_type,payload_json,created_at) VALUES(?,?,?,?,?)`, roomID, seq, typ, b, nowMs())
	return seq, err
}

type server struct{ store *Store }

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", s.health)
	mux.HandleFunc("/v1/rooms", s.create)
	mux.HandleFunc("/v1/rooms/", s.room)
	return withJSON(mux)
}
func withJSON(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func errorJSON(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
func decode(r *http.Request, v any) error { return json.NewDecoder(r.Body).Decode(v) }
func (s *server) health(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, 200, map[string]string{"status": "ok"})
}

type createRequest struct {
	ClientID string `json:"clientId"`
	Rules    Rules  `json:"rules"`
}

func (s *server) create(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		errorJSON(w, 405, "method not allowed")
		return
	}
	var in createRequest
	if err := decode(r, &in); err != nil {
		errorJSON(w, 400, "invalid JSON")
		return
	}
	token, room, err := s.store.CreateRoom(r.Context(), in.ClientID, in.Rules)
	if err != nil {
		errorJSON(w, 400, err.Error())
		return
	}
	writeJSON(w, 201, map[string]any{"token": token, "room": room})
}
func pathParts(path string) []string { return strings.Split(strings.Trim(path, "/"), "/") }
func (s *server) room(w http.ResponseWriter, r *http.Request) {
	p := pathParts(r.URL.Path)
	if len(p) < 3 || p[0] != "v1" || p[1] != "rooms" {
		errorJSON(w, 404, "not found")
		return
	}
	token := p[2]
	if len(p) == 3 && r.Method == "GET" {
		room, err := s.store.roomByToken(r.Context(), token)
		if err != nil {
			errorJSON(w, 404, "room not found")
			return
		}
		writeJSON(w, 200, room)
		return
	}
	if len(p) != 4 {
		errorJSON(w, 404, "not found")
		return
	}
	switch p[3] {
	case "join":
		s.joinHTTP(w, r, token)
	case "start":
		s.startHTTP(w, r, token)
	case "events":
		s.eventsHTTP(w, r, token)
	default:
		errorJSON(w, 404, "not found")
	}
}

type clientRequest struct {
	ClientID string `json:"clientId"`
}

func (s *server) joinHTTP(w http.ResponseWriter, r *http.Request, token string) {
	if r.Method != "POST" {
		errorJSON(w, 405, "method not allowed")
		return
	}
	var in clientRequest
	if err := decode(r, &in); err != nil {
		errorJSON(w, 400, "invalid JSON")
		return
	}
	room, err := s.store.JoinRoom(r.Context(), token, in.ClientID)
	if err != nil {
		errorJSON(w, 404, "room not found")
		return
	}
	writeJSON(w, 200, room)
}
func (s *server) startHTTP(w http.ResponseWriter, r *http.Request, token string) {
	if r.Method != "POST" {
		errorJSON(w, 405, "method not allowed")
		return
	}
	var in clientRequest
	if err := decode(r, &in); err != nil {
		errorJSON(w, 400, "invalid JSON")
		return
	}
	room, err := s.store.StartRoom(r.Context(), token, in.ClientID)
	if err != nil {
		if err.Error() == "only the host can start the room" {
			errorJSON(w, 403, err.Error())
		} else {
			errorJSON(w, 409, err.Error())
		}
		return
	}
	writeJSON(w, 200, room)
}
func (s *server) eventsHTTP(w http.ResponseWriter, r *http.Request, token string) {
	if r.Method != "GET" {
		errorJSON(w, 405, "method not allowed")
		return
	}
	var after int64
	_, _ = fmt.Sscanf(r.URL.Query().Get("after"), "%d", &after)
	events, err := s.store.Events(r.Context(), token, after)
	if err != nil {
		errorJSON(w, 404, "room not found")
		return
	}
	if events == nil {
		events = []Event{}
	}
	writeJSON(w, 200, map[string]any{"events": events})
}
func main() {
	_ = godotenv.Load()
	path := os.Getenv("AWHILE_DB")
	if path == "" {
		path = "awhile.sqlite"
	}
	store, err := OpenStore(path)
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()
	addr := os.Getenv("AWHILE_ADDR")
	if addr == "" {
		addr = ":8080"
	}
	log.Printf("awhile backend listening on %s", addr)
	log.Fatal(http.ListenAndServe(addr, (&server{store}).routes()))
}
