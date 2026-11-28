package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func testStore(t *testing.T) *Store {
	t.Helper()
	s, err := OpenStore("file:test-" + t.Name() + "?mode=memory&cache=shared")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return s
}

func TestCreateJoinAndIdempotency(t *testing.T) {
	s := testStore(t)
	ctx := context.Background()
	token, room, err := s.CreateRoom(ctx, "host", Rules{PlannedMs: 60000, Protocol: 1})
	if err != nil {
		t.Fatal(err)
	}
	if token == "" || room.Status != "waiting" || room.ParticipantCount != 1 {
		t.Fatalf("unexpected room: %+v", room)
	}
	joined, err := s.JoinRoom(ctx, token, "guest")
	if err != nil {
		t.Fatal(err)
	}
	if joined.ParticipantCount != 2 {
		t.Fatal(joined.ParticipantCount)
	}
	joined, err = s.JoinRoom(ctx, token, "guest")
	if err != nil {
		t.Fatal(err)
	}
	if joined.ParticipantCount != 2 {
		t.Fatal("join was not idempotent")
	}
}

func TestHostStartCreatesSharedAbsoluteEnd(t *testing.T) {
	s := testStore(t)
	ctx := context.Background()
	token, _, err := s.CreateRoom(ctx, "host", Rules{PlannedMs: 60000, ExtensionMs: 5000, Protocol: 1})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.StartRoom(ctx, token, "guest"); err == nil {
		t.Fatal("non-host started room")
	}
	room, err := s.StartRoom(ctx, token, "host")
	if err != nil {
		t.Fatal(err)
	}
	if room.Status != "running" || room.StartedAt == nil || room.EndsAt == nil {
		t.Fatalf("not started: %+v", room)
	}
	if *room.EndsAt-*room.StartedAt != 65000 {
		t.Fatalf("wrong end: %d", *room.EndsAt-*room.StartedAt)
	}
	events, err := s.Events(ctx, token, 0)
	if err != nil || len(events) != 1 || events[0].Type != "started" {
		t.Fatalf("events: %v %+v", err, events)
	}
	var payload map[string]any
	if err = json.Unmarshal(events[0].Payload, &payload); err != nil || payload["endsAt"] == nil {
		t.Fatal("started payload missing end")
	}
}

func TestHTTPRoomLifecycle(t *testing.T) {
	s := testStore(t)
	h := (&server{s}).routes()
	create := httptest.NewRequest(http.MethodPost, "/v1/rooms", strings.NewReader(`{"clientId":"host","rules":{"plannedMs":120000,"extensionMs":0}}`))
	create.Header.Set("Content-Type", "application/json")
	rr := httptest.NewRecorder()
	h.ServeHTTP(rr, create)
	if rr.Code != 201 {
		t.Fatal(rr.Code, rr.Body.String())
	}
	var response struct {
		Token string `json:"token"`
	}
	if err := json.NewDecoder(rr.Body).Decode(&response); err != nil || response.Token == "" {
		t.Fatal("missing token")
	}
	join := httptest.NewRequest(http.MethodPost, "/v1/rooms/"+response.Token+"/join", strings.NewReader(`{"clientId":"guest"}`))
	jr := httptest.NewRecorder()
	h.ServeHTTP(jr, join)
	if jr.Code != 200 {
		t.Fatal(jr.Code, jr.Body.String())
	}
}
