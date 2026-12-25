"""Reproducible public workshop kit, with no local corpora, traces or weights."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
ROOT = Path(__file__).resolve().parents[1] / 'dist'
FILES = {
    'README.md':'BUILDER.md', 'LICENSE':'training/LICENSE', 'package.json':'builder-package.json',
    'builder-cli.mjs':'builder-cli.mjs', 'build-engine.js':'build-engine.js',
    'training/trainer.js':'training/trainer.js', 'policy_harness.py':'policy_harness.py',
    'training/transformer.py':'training/transformer.py', 'requirements.txt':'training/requirements.txt'
}
if __name__ == '__main__':
    with ZipFile(ROOT/'SkillLoop-Builder.zip','w') as archive:
        for path, original in FILES.items():
            item = ZipInfo('skillloop-builder/'+path)
            item.compress_type = ZIP_DEFLATED
            item.external_attr = 0o100644 << 16
            archive.writestr(item,(ROOT/original).read_bytes())
