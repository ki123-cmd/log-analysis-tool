import importlib.util
import os
import sys
import unittest
from pathlib import Path
from unittest import mock


MODULE_PATH = Path(__file__).parents[1] / "utilities" / "notify_creator.py"
SPEC = importlib.util.spec_from_file_location("notify_creator", MODULE_PATH)
notify_creator = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(notify_creator)


class NotifyCreatorTests(unittest.TestCase):
    def test_default_message_is_plain_text_for_fixed_creator(self):
        content = notify_creator.build_text("TEST-001", notify_creator.FIXED_CREATOR)
        self.assertIn("接收人：武双科", content)
        self.assertNotIn("@武双科", content)

    def test_empty_creator_is_rejected(self):
        with self.assertRaises(ValueError):
            notify_creator.build_text("TEST-001", " ")

    def test_platform_success_requires_code_zero(self):
        self.assertTrue(notify_creator.parse_success('{"code": 0}'))
        self.assertFalse(notify_creator.parse_success('{"code": 1}'))
        self.assertFalse(notify_creator.parse_success('{"message": "ok"}'))
        self.assertFalse(notify_creator.parse_success("not-json"))

    def test_default_mode_only_previews(self):
        with mock.patch.object(notify_creator, "send") as send:
            result = notify_creator.main(["--issue", "TEST-001"])
        self.assertEqual(result, 0)
        send.assert_not_called()

    def test_send_requires_webhook_environment(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            result = notify_creator.main(["--issue", "TEST-001", "--send"])
        self.assertEqual(result, 2)

    def test_send_accepts_only_explicit_platform_success(self):
        with mock.patch.dict(
            os.environ, {"IFLYTEK_WEBHOOK_URL": "https://example.invalid/hook"}
        ), mock.patch.object(notify_creator, "send", return_value='{"code":0}'):
            result = notify_creator.main(["--issue", "TEST-001", "--send"])
        self.assertEqual(result, 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
