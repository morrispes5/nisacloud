# Claude Code project instructions

Follow the GitHub continuity instructions in AGENTS.md at every milestone and blocker, even when switching accounts or environments mid-phase. Check the latest remote handoff before resuming.

Start with [HANDOFF.md](HANDOFF.md) and [spec/INDEX.md](spec/INDEX.md). The shared source of project state is spec/TASKS.md. The original private kit in docs/ may be absent or stale. Prioritize the five weighted exam outcomes. Follow ADR-10 for storage.

@AGENTS.md

Read the actual AGENTS.md if imports are unavailable. Start with spec/AGENT_PROMPTS.md. Maintain the same architecture and TASKS status as Codex. Use repository-local context, not implicit chat history. Before a tool action that creates resources, incurs cost, deploys or deletes data, obtain owner approval. Never expose secrets or claim unexecuted tests passed.
