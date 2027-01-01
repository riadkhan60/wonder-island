# Breaks the code on purpose, runs one test file, says whether the test noticed, and always puts the code back.
#
#   python3 tools/breaks/break.py <label> <test path> <file> <old text> <new text> [<file> <old text> <new text> ...]
#
# Each <old text> must occur exactly once in its file. Prints one line:
#   <label>: CAUGHT (exit 1) :: × the tests that failed
#   <label>: NOT CAUGHT (exit 0)       <- a gap: no test notices this mistake
# A break can also make the code run for ever. Tests that are still at it after LIMIT seconds (600,
# or what the environment says) are stopped, and that counts as caught: they would never pass.
#
# Run it from the repository's root, one break at a time, and not while the whole suite or a
# development server is using the same files.
import os
import signal
import subprocess
import sys

if len(sys.argv) < 6 or (len(sys.argv) - 3) % 3:
    sys.exit("usage: python3 tools/breaks/break.py <label> <test path> <file> <old text> <new text> [<file> <old text> <new text> ...]")
label, test = sys.argv[1], sys.argv[2]
edits = sys.argv[3:]
LIMIT = float(os.environ.get("LIMIT", 600))
# Whoever stops this script still gets the code back as it was.
signal.signal(signal.SIGTERM, lambda *_: sys.exit(f"{label}: stopped"))
run = None
# Each file as it was before the first change to it, so a file changed twice still goes back whole.
backups = {}
try:
    for i in range(0, len(edits), 3):
        path, old, new = edits[i], edits[i + 1], edits[i + 2]
        text = open(path).read()
        if text.count(old) != 1:
            sys.exit(f"{label}: could not apply: the old text occurs {text.count(old)} times in {path}")
        backups.setdefault(path, text)
        open(path, "w").write(text.replace(old, new))
    # In a group of its own, so that the helpers it starts can be stopped with it.
    run = subprocess.Popen(["npx", "vitest", "run", test], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, start_new_session=True)
    try:
        out, _ = run.communicate(timeout=LIMIT)
    except subprocess.TimeoutExpired:
        print(f"{label}: CAUGHT (still running after {LIMIT:.0f} seconds)")
    else:
        failed = [line.strip()[:150] for line in out.split("\n") if line.strip().startswith("×")]
        print(f"{label}: {'CAUGHT' if run.returncode else 'NOT CAUGHT'} (exit {run.returncode}) :: {' | '.join(failed[:4])}")
finally:
    for path, text in backups.items():
        open(path, "w").write(text)
    if run and run.poll() is None:
        os.killpg(run.pid, signal.SIGKILL)
