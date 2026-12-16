"""Runs the node tests of the visual-state-matrix scripts (planning always, browser run when a
playwright engine and Chrome exist: those tests skip themselves otherwise)."""
from __future__ import annotations

import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


@unittest.skipUnless(shutil.which("node"), "node is not installed")
class StateMatrixNodeTest(unittest.TestCase):
    def test_node_suite_passes(self) -> None:
        run = subprocess.run(
            ["node", "--test", *sorted(str(p) for p in (ROOT / "tests" / "state-matrix").glob("*.test.mjs"))],
            capture_output=True, text=True, timeout=300,
        )
        self.assertEqual(run.returncode, 0, f"node --test failed:\n{run.stdout[-3000:]}\n{run.stderr[-1000:]}")


if __name__ == "__main__":
    unittest.main()
