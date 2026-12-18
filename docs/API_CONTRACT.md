# Future API Contract

> **Documentation only.** v1 has no server. Every method below is implemented today as a local
> service function; this file defines the shape a future HTTP/PostgREST layer should expose so the
> UI can switch without redesign. Types mirror `src/domain/types.ts`.

---

## 0. Conventions

- Base URL: `https://api.betaswap.app/v1` (future).
- Auth: `Authorization: Bearer <supabase-jwt>`; user id derived from the token, **never** from the body.
- Money-like values never appear here; XP/credits are integers and server-computed.
- Errors use one envelope:

```json
{ "error": { "code": "ROUND_FULL", "message": "รอบนี้เต็มแล้ว", "field": "roundId", "details": {} } }
```

| HTTP | code examples |
| --- | --- |
| 400 | `VALIDATION_FAILED`, `INVALID_URL`, `NEGATIVE_AMOUNT` |
| 401 | `UNAUTHENTICATED` |
| 403 | `NOT_PROJECT_TEAM`, `NOT_PARTICIPANT`, `NOT_MODERATOR`, `NDA_REQUIRED` |
| 404 | `NOT_FOUND` |
| 409 | `ALREADY_JOINED`, `ALREADY_APPLIED`, `DUPLICATE_SUBMISSION`, `ROUND_FULL`, `ROUND_CLOSED`, `ALREADY_DECIDED` |
| 413 | `PAYLOAD_TOO_LARGE` |
| 422 | `ELIGIBILITY_FAILED` (body: `{ reasons: string[] }`) |
| 429 | `RATE_LIMITED` (+ `Retry-After`) |

Pagination: `?limit=20&cursor=<opaque>`; responses `{ items: T[], nextCursor: string | null }`.

Currency of time: ISO-8601 UTC strings (`2026-11-29T09:30:00.000Z`).

---

## 1. Repository interfaces (client-side swap points)

Each domain area exposes one interface; the v1 implementation reads/writes the local DB, the future
implementation calls the endpoints below.

```ts
export interface ProjectRepo {
  list(query: ProjectQuery): Promise<ProjectCard[]>;
  get(id: string): Promise<ProjectDetail>;
  create(input: ProjectInput): Promise<Project>;
  update(id: string, input: ProjectInput): Promise<Project>;
  setStatus(id: string, action: ProjectAction): Promise<Project>;
  remove(id: string): Promise<void>;
  saveRound(input: RoundInput): Promise<BetaRound>;
  saveBuild(input: BuildInput): Promise<BuildVersion>;
  saveTestPlan(roundId: string, plan: TestPlanInput): Promise<void>;
}

export interface ParticipationRepo {
  join(roundId: string, input: JoinInput): Promise<JoinResult>;
  withdraw(applicationId: string): Promise<void>;
  decide(applicationId: string, input: DecisionInput): Promise<void>;
  invite(roundId: string, userId: string, message: string): Promise<Invitation>;
  respond(invitationId: string, input: InvitationResponse): Promise<Membership>;
  removeParticipant(membershipId: string): Promise<void>;
  complete(membershipId: string): Promise<CompletionResult>;
}

export interface FeedbackRepo {
  saveBug(input: BugInput): Promise<BugReport>;
  saveReview(input: ReviewInput): Promise<Review>;
  saveSurvey(input: SurveyResponseInput): Promise<SurveyResponse>;
  decide(input: FeedbackDecisionInput): Promise<DecisionResult>;
  toggleTestCase(input: TestCaseProgressInput): Promise<TestCaseProgress>;
}

export interface SocialRepo {
  conversations(): Promise<ConversationSummary[]>;
  messages(conversationId: string, cursor?: string): Promise<Message[]>;
  send(conversationId: string, body: string, replyToId?: string): Promise<Message>;
  react(messageId: string, emoji: string): Promise<void>;
  posts(query: FeedQuery): Promise<Post[]>;
  comment(postId: string, body: string): Promise<PostComment>;
  follow(target: FollowTarget): Promise<{ following: boolean }>;
  announce(input: AnnouncementInput): Promise<Announcement>;
}

export interface ProgressionRepo {
  stats(userId: string): Promise<UserStats>;
  ledger(userId: string, cursor?: string): Promise<LedgerEntry[]>;
  missions(): Promise<MissionState[]>;
  claimMission(code: string, periodKey: string): Promise<ClaimResult>;
  achievements(userId: string): Promise<UserAchievement[]>;
  leaderboard(limit?: number): Promise<LeaderboardRow[]>;
}
```

---

## 2. Projects

### `GET /projects`
Query: `q, category, platform, access, status, sort=recommended|newest|trending|rating|deadline, available=1, following=1, limit, cursor`

```json
{
  "items": [{
    "id": "p_01J...",
    "title": "PocketLedger",
    "tagline": "สมุดบัญชีรายรับรายจ่ายแบบ Private-first",
    "category": "web-app",
    "platforms": ["web", "android"],
    "access": "closed",
    "status": "published",
    "coverUrl": "https://cdn.../cover.webp",
    "tags": ["Fintech", "Productivity"],
    "owner": { "id": "u_...", "handle": "nontbuilds", "displayName": "นนท์ ธนวัฒน์", "avatarUrl": null, "isDemo": false },
    "rating": { "average": 4.0, "count": 1 },
    "openRound": { "id": "r_...", "number": 2, "name": "รอบที่ 2 — หน้าสรุปรายเดือน", "slots": 12, "slotsLeft": 11, "endsAt": "2026-12-08T16:59:59.000Z", "access": "closed" },
    "testerCount": 3,
    "followers": 12,
    "viewer": { "joined": false, "applied": false, "following": false }
  }],
  "nextCursor": null
}
```

### `POST /projects`
```json
{
  "title": "PocketLedger",
  "tagline": "สมุดบัญชีรายรับรายจ่ายแบบ Private-first",
  "description": "…",
  "category": "web-app",
  "platforms": ["web", "android"],
  "tags": ["Fintech"],
  "media": [{ "kind": "image", "url": "https://…", "caption": "หน้าสรุป" }],
  "links": { "website": "https://…", "download": "", "earlyAccess": "https://…" },
  "eligibility": { "minLevel": 1, "minReputation": 0, "requiredPlatforms": [], "notes": "" },
  "ndaRequired": true,
  "ndaText": "…",
  "terms": "…",
  "access": "closed"
}
```
`201` → `{ "project": Project }`. Server validates URL schemes (`https` only), lengths and category.

### `POST /projects/:id/status`
```json
{ "action": "publish" }
```
`publish | pause | reopen | close | archive | unarchive`. Errors: `NO_ROUNDS` (409), `NOT_PROJECT_TEAM` (403).

### `POST /projects/:id/rounds`
```json
{
  "name": "รอบที่ 3 — Performance pass",
  "access": "closed",
  "slots": 2,
  "startsAt": "2026-11-25T00:00:00.000Z",
  "endsAt": "2026-12-05T23:59:59.000Z",
  "instructions": "…",
  "rewardXp": 120,
  "rewardCredits": 30,
  "ndaRequired": true,
  "eligibility": { "minLevel": 2, "minReputation": 10, "requiredPlatforms": [], "notes": "" }
}
```

### `PUT /rounds/:id/test-plan`
```json
{
  "testCases": [{ "id": null, "title": "นำเข้า CSV", "description": "…", "required": true }],
  "survey": {
    "title": "แบบสอบถามท้ายรอบ",
    "description": "…",
    "questions": [{ "id": "q1", "type": "rating", "label": "ความพึงพอใจ", "help": "", "required": true, "options": [] }]
  }
}
```

---

## 3. Participation

### `POST /rounds/:roundId/join`
```json
{ "message": "สนใจครับ ทดสอบแอปการเงินมาหลายตัว", "ndaAccepted": true, "ndaVersion": "v1" }
```
`200` open beta → `{ "mode": "joined", "membership": Membership }`
`202` closed beta → `{ "mode": "applied", "application": Application }`

Errors: `ROUND_FULL`, `ROUND_CLOSED`, `ALREADY_JOINED`, `ALREADY_APPLIED`, `NDA_REQUIRED`,
`ELIGIBILITY_FAILED` (`{ reasons }`), `PROJECT_ARCHIVED`.

### `POST /applications/:id/decision`
```json
{ "decision": "approved", "note": "ยินดีต้อนรับ" }
```
`200` → `{ "application": Application, "membership": Membership | null }`.
Server re-checks capacity inside the transaction → `ROUND_FULL` if the last slot was taken.

### `POST /rounds/:roundId/invitations`
```json
{ "userId": "u_...", "message": "รอบนี้เน้นหน้าสรุปรายเดือน" }
```

### `POST /invitations/:id/respond`
```json
{ "accept": true, "ndaAccepted": true }
```

### `POST /memberships/:id/complete`
No body. Idempotent (`ALREADY_COMPLETED` 409). Grants the round completion reward exactly once.

### `DELETE /memberships/:id`
Team-only removal (`NOT_PROJECT_TEAM`).

---

## 4. Feedback

### `POST /rounds/:roundId/bugs`
```json
{
  "buildId": "b_...",
  "title": "ปุ่มบันทึกไม่ตอบสนองบน Safari",
  "description": "…",
  "severity": "high",
  "steps": "1. …\n2. …",
  "expected": "…",
  "actual": "…",
  "environment": { "os": "iOS 18", "browser": "Safari", "device": "iPhone 14", "build": "0.9.2" },
  "attachments": [{ "kind": "image", "storagePath": "u_.../bug/abc.webp", "bytes": 91234 }]
}
```
`201` → `{ "bug": BugReport }`. Requires membership (`NOT_PARTICIPANT` 403). Duplicate title per
round/author → `DUPLICATE_SUBMISSION` 409.

### `PATCH /bugs/:id`
Same body minus `attachments`; only while `status != 'accepted'`. Resubmission after
`needs-revision` sets `status = 'submitted'` and appends a `feedback_event`.

### `POST /rounds/:roundId/reviews`
```json
{ "rating": 4, "title": "ใช้งานง่าย", "body": "…" }
```
One review per round/author (`DUPLICATE_SUBMISSION`).

### `PUT /surveys/:surveyId/response`
```json
{ "answers": { "q1": 4, "q2": "หน้าสรุปรายเดือน", "q3": ["ช้า"] }, "submit": true }
```
`422 VALIDATION_FAILED` with `missingQuestionIds` when required answers are absent.

### `POST /submissions/:kind/:id/decision`
`kind ∈ bug | review | survey`
```json
{ "status": "accepted", "reason": "ขั้นตอนชัดเจน", "bonusXp": 20 }
```
`200` → `{ "decision": FeedbackDecision, "granted": true, "xpAwarded": 50, "bonusXp": 20 }`

Guarantees:
- team-only (`NOT_PROJECT_TEAM`),
- `bonusXp` clamped `0..200` server-side,
- ledger `unique (user_id, key)` makes retries safe (`granted: false` on replay, `200`),
- rejecting requires `reason` (`VALIDATION_FAILED`).

### `PUT /test-cases/:id/progress`
```json
{ "done": true, "note": "คีย์บอร์ดตอบสนองดี" }
```
Completing all *required* items grants the checklist reward once per round/user.

---

## 5. Progression

### `GET /me/stats`
```json
{
  "xp": 415, "level": 3, "levelTitle": "Explorer",
  "xpIntoLevel": 115, "xpForNextLevel": 300, "xpToNextLevel": 185,
  "credits": 87, "reputation": 44, "reputationBand": "น่าเชื่อถือ",
  "acceptedBugs": 5, "acceptedReviews": 2, "completedTests": 1, "achievements": ["bug-hunter"]
}
```

### `GET /me/ledger?type=xp|credits|reputation&limit=50`
```json
{ "items": [{ "id": "xp_...", "amount": 50, "source": "bug-accepted", "reason": "Bug ได้รับอนุมัติ: …", "sourceId": "bug_...", "createdAt": "2026-11-28T10:00:00.000Z" }] }
```

### `GET /me/missions`
```json
{ "items": [{ "code": "daily-bug", "title": "ส่ง Bug Report 1 รายการ", "cadence": "daily", "periodKey": "2026-11-29", "progress": 0, "target": 1, "complete": false, "claimed": false, "xpReward": 30, "creditReward": 5 }] }
```

### `POST /me/missions/:code/claim`
```json
{ "periodKey": "2026-11-29" }
```
`200` → `{ "xp": 30, "credits": 5 }`; `ALREADY_CLAIMED` 409 on replay.

### `GET /leaderboard?scope=all|tester|developer&sort=xp|reputation|bugs&limit=50`
```json
{ "items": [{ "rank": 1, "user": { "id": "u_...", "handle": "mintqa", "displayName": "มิ้นท์ วรินทร์" }, "xp": 1415, "level": 6, "reputation": 96, "acceptedBugs": 18, "completedTests": 4 }] }
```

---

## 6. Social

### `GET /conversations`
```json
{ "items": [{ "id": "c_...", "kind": "dm", "title": "มิ้นท์ วรินทร์", "participants": [{"id":"u_...","handle":"mintqa"}], "unread": 2, "lastMessageAt": "…", "lastMessage": { "authorId": "u_...", "body": "เยี่ยมเลยครับ" } }] }
```

### `POST /conversations/:id/messages`
```json
{ "body": "เพิ่งเล่นจบด่าน 5 @nontbuilds", "replyToId": "msg_..." }
```
`201` → `{ "message": Message }` with `mentions` resolved server-side.
Rate limit 30/min (`429 RATE_LIMITED`).

### `PUT /messages/:id`
```json
{ "body": "แก้ไขแล้ว" }
```
Own message only, 15-minute edit window (`EDIT_WINDOW_CLOSED` 409).

### `POST /messages/:id/reactions`
```json
{ "emoji": "🔥" }
```
Toggle semantics: same user+emoji removes the reaction.

### `GET /feed?filter=all|following|mine|questions&cursor=`
```json
{ "items": [{ "id": "post_...", "kind": "update", "body": "Build 0.9.2 ออกแล้ว", "author": { "id": "u_...", "handle": "nontbuilds" }, "project": { "id": "p_...", "title": "PocketLedger" }, "reactions": [{ "emoji": "🎉", "count": 2, "mine": true }], "commentCount": 2, "createdAt": "…" }] }
```

### `POST /feed`
```json
{ "projectId": "p_...", "roundId": "r_...", "kind": "update", "body": "…" }
```

### `POST /posts/:id/comments`
```json
{ "body": "@mintqa เห็นด้วยครับ", "replyToId": null }
```

### `POST /follows`
```json
{ "targetType": "project", "targetId": "p_..." }
```
`200` → `{ "following": true }` (toggle).

### `POST /projects/:id/announcements`
```json
{ "roundId": "r_...", "title": "Build ใหม่", "body": "…", "pinned": true }
```

---

## 7. Notifications & reports

### `GET /notifications?unread=1&cursor=`
```json
{ "items": [{ "id": "n_...", "kind": "decision", "title": "Bug ของคุณได้รับอนุมัติ", "body": "เพิ่มข้อมูลอุปกรณ์…", "link": "/feedback/bug_...", "read": false, "createdAt": "…" }], "unreadCount": 3 }
```

### `POST /notifications/read`
```json
{ "ids": ["n_..."], "all": false }
```

### `POST /reports`
```json
{ "targetType": "post", "targetId": "post_...", "reason": "เนื้อหาหมิ่นผู้อื่น", "details": "…" }
```
`201` → `{ "report": UserReport }`; duplicate open report by same user → `DUPLICATE_REPORT` 409.

### `PATCH /reports/:id`
Moderator only.
```json
{ "status": "resolved", "note": "ลบเนื้อหาแล้ว" }
```

---

## 8. Realtime (future)

| Channel | Payload |
| --- | --- |
| `messages:conversation_id=eq.<id>` | `INSERT`/`UPDATE` on `messages` |
| `reactions:message_id=in.(...)` | `INSERT`/`DELETE` on `message_reactions` |
| `notifications:user_id=eq.<uid>` | `INSERT` on `notifications` |
| `presence` | **not planned** — v1 deliberately avoids fake online status, and presence is not required for the product's core loops |

---

## 9. Mapping to v1 service functions

| v1 function (`src/services/…`) | Future endpoint |
| --- | --- |
| `upsertProject` | `POST /projects`, `PATCH /projects/:id` |
| `setProjectStatus` | `POST /projects/:id/status` |
| `upsertRound` | `POST /projects/:id/rounds`, `PATCH /rounds/:id` |
| `replaceTestCases`, `replaceSurvey` | `PUT /rounds/:id/test-plan` |
| `requestParticipation` | `POST /rounds/:roundId/join` |
| `decideApplication` | `POST /applications/:id/decision` |
| `inviteTester`, `respondInvitation` | `/rounds/:id/invitations`, `/invitations/:id/respond` |
| `completeParticipation` | `POST /memberships/:id/complete` |
| `saveBugReport`, `saveReview`, `saveSurveyResponse` | `/rounds/:id/bugs`, `/rounds/:id/reviews`, `/surveys/:id/response` |
| `decideFeedback` | `POST /submissions/:kind/:id/decision` |
| `toggleTestCase` | `PUT /test-cases/:id/progress` |
| `grantReward`, `grantXp`, `grantCredits` | **internal only** (RPC), never exposed |
| `syncAchievements` | trigger `sync_achievements(user_id)` |
| `claimMissionReward` | `POST /me/missions/:code/claim` |
| `sendMessage`, `editMessage`, `toggleMessageReaction` | `/conversations/:id/messages`, `PUT/DELETE /messages/:id` |
| `createPost`, `addPostComment`, `togglePostReaction` | `/feed`, `/posts/:id/comments`, `/posts/:id/reactions` |
| `toggleFollow` | `POST /follows` |
| `addAnnouncement` | `POST /projects/:id/announcements` |
| `createReport`, `updateReportStatus` | `POST /reports`, `PATCH /reports/:id` |
| `markNotificationRead` | `POST /notifications/read` |

---

## 10. Compatibility guarantees

- Every error code ships with a Thai `message` so the current toasts can render it unchanged.
- Field names match `src/domain/types.ts` (camelCase) in JSON; SQL uses snake_case with a mapping
  layer so the domain types stay untouched.
- The local `Database` export format (§9 of `FUTURE_BACKEND.md`) is versioned; importers must accept
  `version: "1"` bundles indefinitely or return `UNSUPPORTED_VERSION`.
