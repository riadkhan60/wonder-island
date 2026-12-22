# Breaks the code on purpose, runs one test file, says whether the test noticed, and always puts the code back.
#
#   python3 tools/breaks/break.py <label> <test path> <file> <old text> <new text> [<file> <old text> <new text> ...]
#
# Each <old text> must occur exactly once in its file. Prints one line:
#   <label>: CAUGHT (exit 1) :: × the tests that failed
#   <label>: NOT CAUGHT (exit 0)       <- a gap: no test notices this mistake
#
# Run it from the repository's root, one break at a time, and not while the whole suite or a
# development server is using the same files.
import subprocess
import sys

if len(sys.argv) < 6 or (len(sys.argv) - 3) % 3:
    sys.exit("usage: python3 tools/breaks/break.py <label> <test path> <file> <old text> <new text> [<file> <old text> <new text> ...]")
label, test = sys.argv[1], sys.argv[2]
edits = sys.argv[3:]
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
    run = subprocess.run(["npx", "vitest", "run", test], capture_output=True, text=True, timeout=600)
    out = run.stdout + run.stderr
    failed = [line.strip()[:150] for line in out.split("\n") if line.strip().startswith("×")]
    print(f"{label}: {'CAUGHT' if run.returncode else 'NOT CAUGHT'} (exit {run.returncode}) :: {' | '.join(failed[:4])}")
finally:
    for path, text in backups.items():
        open(path, "w").write(text)
