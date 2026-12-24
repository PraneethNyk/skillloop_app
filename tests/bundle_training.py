"""Create the deterministic app download from the reviewed public files only."""
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1] / "dist"
FILES = "README.md LICENSE package.json notes.jsonl trainer.js worker.js planner.js run.mjs reopen.mjs requirements.txt transformer.py research.py".split()
if __name__ == "__main__":
    with ZipFile(ROOT/"SkillLoop-Training.zip","w") as archive:
        for name in FILES:
            info = ZipInfo("skillloop-training/"+name)
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, (ROOT/"training"/name).read_bytes())
