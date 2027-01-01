# ai-toolkit

Reusable tools for working with AI coding agents. For now it holds skills.

## Skills

Each folder in [`skills/`](skills) is one skill: a `SKILL.md` that the agent reads, plus the scripts and files it needs.

| Skill | What it does |
| --- | --- |
| [explainer-video](skills/explainer-video) | Turns a finished script into a narrated Chinese explainer video with charts, captions and covers |

To install one for Claude Code, copy its folder to `~/.claude/skills/` (all projects) or to `.claude/skills/` in one project. Skills with further setup steps describe them in their own README.

## Licence

[MIT](LICENSE). Tools that a skill downloads keep their own licences.
