"""Offline regression coverage for fail-closed editorial output."""

import json
import unittest

from editorial_output import final_text


def records(*events):
    return [json.dumps(event) for event in events]


START = {"type": "turn.started"}
COMPLETE = {"type": "turn.completed"}
TEXT = {"type": "item.completed", "item": {"type": "agent_message", "text": "PASS"}}


class EditorialOutputTests(unittest.TestCase):
    def test_completed_text(self):
        self.assertEqual(final_text(records(START, TEXT, COMPLETE)), "PASS")

    def test_interrupted_text(self):
        with self.assertRaises(ValueError):
            final_text(records(START, TEXT))

    def test_tool_event_even_if_turn_complete(self):
        event = {"type": "item.started", "item": {"type": "command_execution"}}
        with self.assertRaises(ValueError):
            final_text(records(START, event, TEXT, COMPLETE))

    def test_failed_turn(self):
        with self.assertRaises(ValueError):
            final_text(records(START, TEXT, {"type": "turn.failed"}))

    def test_no_text(self):
        with self.assertRaises(ValueError):
            final_text(records(START, COMPLETE))
