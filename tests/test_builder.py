"""Exercise the downloaded workshop from an empty directory."""
from pathlib import Path
import sys, json, tempfile, subprocess, unittest, zipfile
from bundle_builder import ROOT, FILES
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True
from policy_harness import execute, evaluate, parse

class TestBuilder(unittest.TestCase):
    def test_archive_and_cli(self):
        with tempfile.TemporaryDirectory() as output:
            with zipfile.ZipFile(ROOT/'SkillLoop-Builder.zip') as kit:
                self.assertEqual(set(kit.namelist()),{'skillloop-builder/'+f for f in FILES})
                for path, original in FILES.items():
                    self.assertEqual(kit.read('skillloop-builder/'+path),(ROOT/original).read_bytes())
                kit.extractall(output)
            d=Path(output)/'skillloop-builder'
            def run(*args):
                return subprocess.check_output(args,cwd=d,text=True)
            js=['node','builder-cli.mjs']
            run(*js,'train','trial')
            path='trial/final.json'
            evaluation=json.loads(run(*js,'evaluate',path))
            self.assertEqual(evaluation['rank']['total'],12)
            self.assertEqual(evaluation['rank']['passed'],8)
            sample=json.loads(run(*js,'ask',path,'multiply 9 by 6'))
            self.assertEqual(sample['answer'],54)
            self.assertEqual(json.loads(run(*js,'ask',path,'add 1 and 8','rank','off'))['calls'],0)
            for mode in ['scratch','full']:
                run(sys.executable,'training/transformer.py',mode,'--data','trial/training.jsonl','--rights-confirmed','--check')
            run(*js,'train','other','160','27','trial/corpus.json')
            self.assertEqual((d/'other/final.json').read_bytes(),(d/path).read_bytes())

    def test_python_policy(self):
        for q in ['divide -3 by 6','add 3 and 4.1','add 3 and 100','add 1 and 2 and 3']:
            with self.assertRaises(ValueError): parse(q)
        def policy(text):
            return 'report result' if text.startswith('observed') else 'call add'
        self.assertEqual(execute('add 0 and 0',policy)['answer'],0)
        self.assertEqual(execute('add 0 and 0',policy,False)['calls'],0)
        self.assertEqual(execute('multiply 4 by 9',lambda _: 'call multiply')['reason'],'Invalid follow-up')
        self.assertEqual(evaluate([{'op':'multiply','query':'multiply 2 by 2'}],policy)['passed'],0)

if __name__=='__main__':
    unittest.main()
