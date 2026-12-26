# Ma trận truy vết

> Đề xuất · Rà soát 26/12/2026 · Một dòng cho mỗi yêu cầu chính
> Căn cứ từ [PRD](../product/PRD.md), [backlog](backlog.md) và [test-plan](../quality/test-plan.md). Cập nhật khi đổi yêu cầu, module, ca thử hoặc mốc.

Đọc từ mục tiêu tới [cổng mốc](roadmap.md). Mỗi US có hai task A/B trong backlog. Tên module ở đây là ranh giới thiết kế. Các yêu cầu phi chức năng dùng chung ca thử theo PRD. Ca TC có tên trùng mã trong thư mục `tests`, kết quả ở [biên bản](../engineering/first-release.md).

| Mục tiêu | Yêu cầu | Đặc tả | Epic và story | Module / dữ liệu | Nghiệm thu | Mốc |
| --- | --- | --- | --- | --- | --- | --- |
| OBJ-01 | FR-01 | [F-01](../product/specs/preservation.md) | EP-01 / US-01 | LegacyMap / bản gốc | AC-01 / TC-01 | M0 |
| OBJ-01 | FR-02 | [F-02](../product/specs/access.md) | EP-01 / US-02 | Auth / User, Session, Device | AC-02 / TC-02 | M0 |
| OBJ-01 | FR-03 | [F-03](../product/specs/backup.md) | EP-01 / US-03 | Backup / ExportManifest | AC-03 / TC-03 | M0 |
| OBJ-01 | FR-04 | [F-04](../product/specs/quota.md) | EP-01 / US-04 | Budget / UsageGate | AC-04 / TC-04 | M0 |
| OBJ-02 | FR-05 | [F-05](../product/specs/import.md) | EP-02 / US-05 | Import / ContentRevision, SourceLocation | AC-05 / TC-05 | M1 |
| OBJ-02 | FR-06 | [F-06](../product/specs/library.md) | EP-02 / US-06 | Catalog / Content, Attempt | AC-06 / TC-06 | M1 |
| OBJ-02 | FR-07 | [F-07](../product/specs/practice.md) | EP-02 / US-07 | Practice / Attempt | AC-07 / TC-07 | M1 |
| OBJ-02 | FR-08 | [F-08](../product/specs/resume.md) | EP-02 / US-08 | Resume / Attempt, Device | AC-08 / TC-08 | M1 |
| OBJ-03 | FR-09 | [F-09](../product/specs/review.md) | EP-03 / US-09 | Review / Attempt, CardState | AC-09 / TC-09 | M2 |
| OBJ-03 | FR-10 | [F-10](../product/specs/path.md) | EP-03 / US-10 | Planning / Goal, PlanRevision | AC-10 / TC-10 | M2 |
| OBJ-03 | FR-11 | [F-11](../product/specs/today.md) | EP-03 / US-11 | Today / PlanRevision, CardState | AC-11 / TC-11 | M2 |
| OBJ-03 | FR-12 | [F-12](../product/specs/offline.md) | EP-03 / US-12 | Sync / Outbox, PlanRevision, Conflict | AC-12 / TC-12 | M2 |
| OBJ-03 | FR-13 | [F-13](../product/specs/progress.md) | EP-03 / US-13 | Insights / GoalTopic, Attempt | AC-13 / TC-13 | M2 |
| OBJ-04 | FR-14 | [F-14](../product/specs/next.md) | EP-04 / US-14 | Goals / Blueprint, GoalTopic | AC-14 / TC-14 | M3 |
| OBJ-04 | FR-15 | [F-15](../product/specs/next.md) | EP-04 / US-15 | Exam / MockRun, ErrorLog | AC-15 / TC-15 | M3 |
| OBJ-04 | FR-16 | [F-16](../product/specs/next.md) | EP-04 / US-16 | Practice / LabRun, Goal | AC-16 / TC-16 | M3 |
| OBJ-05 | FR-17 | [F-17](../product/specs/later.md) | EP-05 / US-17 | Recovery / ExportManifest, Outbox | AC-17 / TC-17 | M4 |
| OBJ-05 | FR-18 | [F-18](../product/specs/later.md) | EP-05 / US-18 | Reminder / ExportManifest | AC-18 / TC-18 | M4 |
| OBJ-05 | FR-19 | [F-19](../product/specs/later.md) | EP-05 / US-19 | Draft / Markdown | AC-19 / TC-19 | M4 |
| OBJ-03 | FR-20 | [F-20](../product/specs/desktop-practice.md) | EP-03 / US-20 | Typing / PracticeSession, PracticeAttempt | AC-20 / TC-20 | M2 |
| OBJ-04 | FR-21 | [F-21](../product/specs/desktop-practice.md) | EP-04 / US-21 | Passage / PracticeAttempt | AC-21 / TC-21 | M3 |
| OBJ-03 | FR-22 | [F-22](../product/specs/desktop-practice.md) | EP-03 / US-22 | Review / ReviewSnapshot | AC-22 / TC-22 | M3 |
| OBJ-03 | FR-23 | [F-23](../product/specs/desktop-practice.md) | EP-03 / US-23 | Notebook / Item, Note, LegacyMap | AC-23 / TC-23 | M3 |
| OBJ-05 | FR-24 | [F-24](../product/specs/desktop-practice.md) | EP-05 / US-24 | Windows / Device, PracticeSession | AC-24 / TC-24 | M4 |
