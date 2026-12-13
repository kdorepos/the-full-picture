"""Accept complete text only from an unattended Codex editorial run."""

import json
import sys


def final_text(events):
    completed = False
    messages = []
    for line in events:
        event = json.loads(line)
        kind = event["type"]
        if completed:
            raise ValueError("unexpected event after completion")
        if kind in ("thread.started", "turn.started"):
            continue
        if kind == "turn.completed":
            completed = True
        elif kind in ("item.started", "item.updated", "item.completed"):
            item = event["item"]
            if item["type"] not in ("reasoning", "agent_message"):
                raise ValueError("non-text item")
            if kind == "item.completed" and item["type"] == "agent_message":
                messages.append(item["text"])
        else:
            raise ValueError("unexpected event")
    if not completed or not messages or not messages[-1].strip():
        raise ValueError("incomplete response")
    return messages[-1]


if __name__ == "__main__":
    try:
        with open(sys.argv[1], encoding="utf-8") as stream:
            print(final_text(stream))
    except (OSError, KeyError, TypeError, ValueError):
        sys.exit("Astra editorial response was not complete, tool-free text")
