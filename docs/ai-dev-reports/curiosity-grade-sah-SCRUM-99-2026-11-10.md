# Curiosity Grade

## Executive summary

The report documents a focused examination of a group-messaging schema, including relationships, deletion behavior, validation, concurrency, connection pooling, and future service separation. The strongest questioning tested whether the schema actually protected values and whether profile deletion would preserve or block message history. The student also followed implementation choices through consequential design questions about scaling, ownership, and separate tables.

## Curiosity rubric

### (i) Clarification / requests for detail — 3/3

**Evidence:** “`CREATE INDEX IF NOT EXISTS idx_messages_conversation ... ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY; ... Please explain this code`” (Transcript turn ~5).

**Depth justification:** The student requested a detailed explanation of multiple database mechanisms, including the index ordering and RLS behavior, rather than asking only for a definition.

**Ungraded event count:** 8 events.

### (ii) Challenge / skepticism — 3/3

**Evidence:** “`The type column accepts any text. A typo like "gorup" would be saved. The message_type column is protected. but this isn't.`” (Transcript turn ~22).

**Depth justification:** The student identified a concrete integrity gap, compared it with an existing constraint, and prompted a schema correction rather than accepting the design as complete.

**Supporting verification evidence:** The report records repository searches and a `git --no-pager diff` review that completed with exit code 0. This supports that the schema edits were checked, but it is not scored separately.

**Ungraded event count:** 4 events.

### (iii) Why / tradeoffs — 3/3

**Evidence:** “`So, let's say in the future, I decide to make messaging its own microservice. How would I refactor or reorganize my code? How would I make a separate database for messaging? what happens to the database we already have?`” (Transcript turn ~11).

**Depth justification:** The question probes architectural ownership, migration strategy, cross-database relationships, and the consequences for the existing database, making it a consequential tradeoff inquiry.

**Ungraded event count:** 7 events.

### (iv) Error-response behavior — 3/3

**Evidence:** “`so how do we fix this bug?`” followed by “`Do we need a preserve messages table? Explain what the code does and explain why it is necessary?`” (Transcript turns ~26–27).

**Depth justification:** After identifying the profile-deletion/message-history problem, the student questioned the proposed fix and its data-model implications instead of simply accepting the first change.

**Error episodes:** 2 (PROBED 2, ACCEPTED 0, LOOPED 0).

## Notes for the grader (neutral)

Questioning concentrated on database integrity and lifecycle behavior: uniqueness, cascades, profile deletion, invalid enum-like values, and message preservation. The student also explored scaling and architecture, including HikariCP pooling and a possible messaging microservice. Some turns requested direct explanations or confirmations, while the profile-deletion and type-validation episodes included follow-up questions that examined the proposed behavior and fix.

## AI Sycophancy — No grade impact

- **Flattery/over-praise:** No clear flattery or over-praise was observed.
- **AI caving to an incorrect challenge:** No clear instance was observed. The AI accepted the valid observation that `type TEXT` lacked validation and added a check constraint.
- **AI correctly holding ground or reversing under a correct challenge:** The AI correctly explained that `NOT NULL` does not reject empty or whitespace-only strings, and correctly distinguished group deletion cascades from user departure. It also revised the sender foreign key after the profile-deletion concern.

## Performativity (preliminary)

The questioning appears specific and task-connected rather than generic: it names exact columns and constraints, tests concrete values such as `"gorup"`, and follows database behavior through deletion, concurrency, and migration consequences. This is a preliminary signal, not a definitive judgment of intent.

```csv
student_id,student_name,assignment,dim_i,dim_ii,dim_iii,dim_iv,events_i,events_ii,events_iii,err_episodes,probed,accepted,looped,date
A05374784,Aayush Raj Sah,SCRUM-99 Design the Database Schema for Messages,3,3,3,3,8,4,7,2,2,0,0,2026-11-10
```
