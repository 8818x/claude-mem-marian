# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those
roles to the actual label strings used in this repo.

This repo's tracker is local markdown under `tasks/`, so the "label" is the
value written on a task's `Status:` line rather than a tracker label. GitHub
Issues is disabled on the fork repository and is not used.

| Label in mattpocock/skills | Status in our tracker | Meaning                                  |
| -------------------------- | --------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`        | Maintainer needs to evaluate this task   |
| `needs-info`               | `needs-info`          | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`     | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`     | Requires human implementation            |
| `wontfix`                  | `wontfix`             | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), write
the corresponding string from this table on the task's `Status:` line.

`done` is not a triage role. A completed task keeps its last triage status and
records the outcome in the task's Completion Report section.
