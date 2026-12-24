"""Offline real-Git regression tests for live publisher scope gates.

Uses disposable repositories and a local bare origin; no editorial/API calls or live pushes.
"""
import pathlib
import subprocess
import tempfile
import unittest

GATES = pathlib.Path(__file__).with_name("publish_git.sh").resolve()
EPISODE = "web/src/data/episodes/new-episode.json"
HISTORICAL = "web/src/data/episodes/historical.json"
BRANCH = "feat/episode-new-episode"


class PublishGitTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.repo = self.root / "checkout"
        self.repo.mkdir()
        self.origin = self.root / "origin.git"
        self.run_git("init", "--bare", "--initial-branch=main", str(self.origin))
        self.run_git("init", "--initial-branch=main")
        self.run_git("config", "user.name", "Offline Test")
        self.run_git("config", "user.email", "offline@example.invalid")
        self.write(".gitignore", "out/\n.env\n")
        self.write(HISTORICAL, '{"old": true}\n')
        self.run_git("add", ".gitignore", HISTORICAL)
        self.run_git("commit", "-m", "base")
        self.run_git("remote", "add", "origin", str(self.origin))
        self.run_git("push", "-u", "origin", "main")
        self.base = self.run_git("rev-parse", "HEAD")

    def write(self, path, value):
        p = self.repo / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(value)

    def run_git(self, *args):
        return subprocess.run(["git", *args], cwd=self.repo, check=True,
                              capture_output=True, text=True).stdout.strip()

    def gate(self, body):
        return subprocess.run(
            ["bash", "-c", """
set -uo pipefail
fail() { echo "FAILED [$1]: $2"; exit 1; }
source "$1"
json="$2"
branch="$3"
""" + body, "gate-test", str(GATES), EPISODE, BRANCH],
            cwd=self.repo, capture_output=True, text=True
        )

    def assert_blocked(self, result, diagnostic):
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn(diagnostic, result.stdout)
        # The offline test push is unreachable on every failure.
        self.assertEqual(self.run_git("ls-remote", "origin", "refs/heads/" + BRANCH), "")

    def status(self):
        return self.run_git("status", "--porcelain=v1", "--untracked-files=all")

    def test_clean_new_episode_pushes_only_the_verified_commit(self):
        self.write("out/episode/transcript.txt", "ignored")
        self.write(".env", "ignored")
        result = self.gate("""
publish_git_preflight
printf '{"new": true}' > "$json"
publish_git_commit <<'COMMIT'
episode message
COMMIT
git push origin "$publish_commit:refs/heads/$branch"
""")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(self.run_git("rev-parse", "HEAD^"), self.base)
        self.assertEqual(self.run_git("diff-tree", "--no-commit-id", "--name-only",
                                      "-r", "HEAD"), EPISODE)
        self.assertEqual(self.status(), "")
        self.assertTrue(self.run_git("ls-remote", "origin", "refs/heads/" + BRANCH)
                        .startswith(self.run_git("rev-parse", "HEAD")))

    def test_republish_existing_file(self):
        self.write(EPISODE, '{"new": false}')
        self.run_git("add", EPISODE)
        self.run_git("commit", "-m", "original episode")
        self.run_git("push", "origin", "main")
        result = self.gate("""
publish_git_preflight
printf '{"new": true}' > "$json"
publish_git_commit <<'COMMIT'
episode update
COMMIT
""")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(self.run_git("diff-tree", "--no-commit-id", "--name-only",
                                      "-r", "HEAD"), EPISODE)

    def test_dirty_historical_unstaged_is_preserved(self):
        self.write(HISTORICAL, '{"old": false}')
        result = self.gate("publish_git_preflight")
        self.assert_blocked(result, "checkout is dirty")
        self.assertEqual((self.repo / HISTORICAL).read_text(), '{"old": false}')
        self.assertEqual(self.run_git("diff", "--cached", "--name-only"), "")

    def test_dirty_historical_staged_is_preserved(self):
        self.write(HISTORICAL, '{"old": false}')
        self.run_git("add", HISTORICAL)
        result = self.gate("publish_git_preflight")
        self.assert_blocked(result, "checkout is dirty")
        self.assertEqual(self.run_git("diff", "--cached", "--name-only"), HISTORICAL)

    def test_preexisting_untracked_episode_is_preserved(self):
        self.write(EPISODE, '"previous failed run"')
        result = self.gate("publish_git_preflight")
        self.assert_blocked(result, "checkout is dirty")
        self.assertEqual((self.repo / EPISODE).read_text(), '"previous failed run"')

    def test_nonmain_branch_is_rejected(self):
        self.run_git("checkout", "-b", "unreviewed")
        self.assert_blocked(self.gate("publish_git_preflight"), "requires branch main")

    def test_clean_main_with_unpublished_commit_is_rejected(self):
        self.write(HISTORICAL, '{"old": false}')
        self.run_git("commit", "-am", "unpublished unrelated commit")
        self.assert_blocked(self.gate("publish_git_preflight"), "differs from origin main")

    def test_stale_main_is_rejected_without_checkout_mutation(self):
        other = self.root / "other"
        subprocess.run(["git", "clone", str(self.origin), str(other)], check=True,
                       capture_output=True)
        subprocess.run(["git", "-C", str(other), "-c", "user.name=Other",
                        "-c", "user.email=other@example.invalid", "commit",
                        "--allow-empty", "-m", "remote moved"], check=True,
                       capture_output=True)
        subprocess.run(["git", "-C", str(other), "push"], check=True, capture_output=True)
        self.assert_blocked(self.gate("publish_git_preflight"), "differs from origin main")
        self.assertEqual(self.run_git("rev-parse", "HEAD"), self.base)

    def test_concurrent_publish_lock(self):
        result = self.gate("""
publish_git_preflight
# A child publisher in the same checkout must fail; an independently opened
# descriptor cannot acquire the lock already held by this shell.
bash -c 'source "$1"; fail() { echo "$2"; exit 1; }; publish_git_preflight' lock "$1"
""")
        self.assert_blocked(result, "another publisher holds the lock")

    def test_unexpected_after_processing_is_preserved(self):
        for change in (
            f'printf "{{}}" > "{HISTORICAL}"',
            f'printf "{{}}" > "{HISTORICAL}"; git add -- "{HISTORICAL}"',
            'printf "{{}}" > web/src/data/episodes/unrelated.json',
            'git add -- "$json"',
        ):
            with self.subTest(change=change):
                # Each case starts with the clean base. Reset is confined to this test fixture.
                self.run_git("reset", "--hard", self.base)
                self.run_git("clean", "-fd")
                result = self.gate("""
publish_git_preflight
printf "{}" > "$json"
""" + change + """
publish_git_commit <<'COMMIT'
episode message
COMMIT
git push origin "$publish_commit:refs/heads/$branch"
""")
                self.assert_blocked(result, "unexpected working tree changes")
                self.assertEqual(self.run_git("rev-parse", "HEAD"), self.base)
                self.assertTrue(self.status())
                self.assertTrue((self.repo / EPISODE).is_file())

    def test_base_moves_during_processing(self):
        result = self.gate("""
publish_git_preflight
git commit --allow-empty -m 'unrelated commit'
printf '{}' > "$json"
publish_git_commit <<'COMMIT'
episode message
COMMIT
git push origin "$publish_commit:refs/heads/$branch"
""")
        self.assert_blocked(result, "publish base changed")

    def test_late_hook_mutation_never_pushes(self):
        hook = self.repo / ".git/hooks/pre-commit"
        hook.write_text(f"#!/bin/sh\nprintf '{{}}' > '{HISTORICAL}'\ngit add -- '{HISTORICAL}'\n")
        hook.chmod(0o755)
        result = self.gate("""
publish_git_preflight
printf '{}' > "$json"
publish_git_commit <<'COMMIT'
episode message
COMMIT
git push origin "$publish_commit:refs/heads/$branch"
""")
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue("committed scope differs" in result.stdout
                        or "unexpected changes after commit" in result.stdout
                        or "commit failed" in result.stdout, result.stdout + result.stderr)
        self.assertEqual(self.run_git("ls-remote", "origin", "refs/heads/" + BRANCH), "")

    def test_hook_rewrites_episode_blob_never_pushes(self):
        hook = self.repo / ".git/hooks/pre-commit"
        hook.write_text(f"#!/bin/sh\nprintf '{{\"changed\": true}}' > '{EPISODE}'\ngit add -- '{EPISODE}'\n")
        hook.chmod(0o755)
        result = self.gate("""
publish_git_preflight
printf '{}' > "$json"
publish_git_commit <<'COMMIT'
episode message
COMMIT
git push origin "$publish_commit:refs/heads/$branch"
""")
        self.assert_blocked(result, "committed scope differs")


if __name__ == "__main__":
    unittest.main()
