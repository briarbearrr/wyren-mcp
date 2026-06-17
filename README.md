# wyren-mcp

Install the [Wyren](https://wyren.yibby.ai) MCP server and agent skills for Claude Code.

## Install

```bash
# Project-only (current directory)
npx wyren-mcp

# Global (all projects)
npx wyren-mcp --global
```

This adds the Wyren MCP server to your Claude Code config and installs the Wyren skill for guided AI pipeline building.

## What you get

- **MCP Server** — 38 tools for creating, building, executing, and publishing AI workflows
- **Agent Skill** — teaches Claude how to use Wyren tools effectively, with workflow patterns and domain knowledge

## Manual setup

If the installer doesn't work, you can set up manually:

```bash
# Add MCP server (local)
claude mcp add --transport http wyren https://api.wyren.ai/mcp

# Add MCP server (global)
claude mcp add --transport http --scope user wyren https://api.wyren.ai/mcp

# Install skill (via skills CLI)
npx skills add briarbearrr/wyren-mcp
```

## Upgrading from older versions

Versions `<= 1.2.x` installed a local render-worker daemon that started at login. Rendering now
runs entirely server-side, so that worker has been retired. Running `npx wyren-mcp` (any 1.3.0+
version) automatically removes the leftover login service. To remove it explicitly:

```bash
npx wyren-mcp --uninstall
```

This stops and removes the old worker service and its log; the MCP server, skill, and your login
key (`~/.wyren/config.json`) are left in place.
