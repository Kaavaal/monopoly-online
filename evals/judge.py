"""Promptfoo grading provider for llm-rubric: one plain claude -p call, so the judge uses the same login."""
import subprocess


def call_api(prompt, options, context):
    run = subprocess.run(["claude", "-p", prompt, "--model", "haiku", "--setting-sources", "project",
                          "--strict-mcp-config", "--tools", ""], capture_output=True, text=True, timeout=300)
    return {"output": run.stdout} if run.returncode == 0 else {"error": run.stderr[-500:]}
