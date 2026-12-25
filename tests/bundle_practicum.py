"""Reproducible practicum ZIP assembled from an explicit list of public teaching files."""
from pathlib import Path
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
import hashlib,json,subprocess

root=Path(__file__).resolve().parents[1]
dist=root/'dist'
base=root/'tests'
files={
    'README.md':dist/'PRACTICUM.md','LICENSE':dist/'training/LICENSE',
    'BUILD_STEPS.md':dist/'BUILD_STEPS.md','bridge.py':dist/'bridge.py',
    'minibatches.py':dist/'minibatches.py','run.py':base/'run_learner.py',
    'baseline/student.py':base/'student_baseline.py','revised/student.py':base/'student_revised.py',
    'assignment.md':base/'assignment.md','assess.py':base/'assess.py','confirm.py':base/'confirm.py',
    'recheck.py':base/'recheck.py'
}
checksums={
    'assignment.md':'97b29af4eda6ec1655b388297e3b8962f6b0a0ae65c039f847f3242050a93e4b',
    'assess.py':'d9f7e12bd20fb5ed11aae15e28d0c6d2c2d98182ec8e7a0af951dacc561a87c5',
    'baseline/lessons.md':'ab206efe11e89b2c9acac1e4910370ef4d426bd20ec3db060a9f4bdaa7e80165',
    'revised/lessons.md':'ad3656949824f7d906ec8c151220d61c166d79dbdc626034fd92f3cfa8ff0cdc'
}
if __name__=='__main__':
    data={k:v.read_bytes() for k,v in files.items()}
    for name in ('baseline','revised'):
        data[name+'/lessons.md']=subprocess.check_output(['node','tests/packet.mjs',name],cwd=root)
    for key,value in checksums.items():
        assert hashlib.sha256(data[key]).hexdigest()==value, key+' changed. Version the experiment before replacing it.'
    data['mine/START.md']=b'Read ../assignment.md and create student.py here. Run python run.py mine from the parent directory.\n'
    evidence=(dist/'evidence.js').read_text().strip().removeprefix('export const evidence=').removesuffix(';')
    data['recorded-runs.json']=(json.dumps(json.loads(evidence),indent=1)+'\n').encode()
    data['checksums.txt']=''.join(hashlib.sha256(v).hexdigest()+'  '+k+'\n' for k,v in data.items()).encode()
    with ZipFile(dist/'SkillLoop-Practicum.zip','w') as archive:
        for path,contents in data.items():
            info=ZipInfo('skillloop-practicum/'+path)
            info.compress_type=ZIP_DEFLATED
            info.external_attr=0o100644<<16
            archive.writestr(info,contents)
