import unittest
import sys
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]/"dist"
sys.path.insert(0, str(root/"training"))
sys.dont_write_bytecode = True
from transformer import DEFAULT, read_records, tokenize_rows
from bundle_training import FILES

class TrainingTest(unittest.TestCase):
    def test_archive(self):
        with ZipFile(root/"SkillLoop-Training.zip") as z:
            self.assertEqual(len(z.namelist()),len(FILES))
            for name in FILES:
                self.assertEqual(z.read("skillloop-training/"+name),(root/"training"/name).read_bytes())

    def test_splits(self):
        examples = read_records(DEFAULT, "SkillLoop contributors")
        self.assertEqual(len(examples),10)
        with self.assertRaises(ValueError):
            read_records(DEFAULT, "unattributed")
        self.assertEqual(len({s["group"] for s in examples}),10)

    def test_sft_alignment(self):
        encode = lambda t:list(t.encode("utf-8"))
        rows = read_records(DEFAULT)
        sets = tokenize_rows(rows,encode,256,257,128,True)
        for key,records in sets.items():
            items=[r for r in rows if r["split"]==key]
            for item,record in zip(items,records,strict=True):
                expected = encode(item["answer"])+[257]
                self.assertEqual([x for x in record["labels"] if x!=-100],expected)
                self.assertEqual(record["input_ids"][-len(expected):],expected)
        with self.assertRaises(ValueError):
            tokenize_rows(rows,encode,256,257,4,True)

    def test_scratch_alignment(self):
        rows = read_records(DEFAULT)
        sets = tokenize_rows(rows,lambda t:list(t.encode("utf-8")),256,257,16,False)
        for split,records in sets.items():
            self.assertTrue(all(len(s["input_ids"])<=16 for s in records))
            labels=[t for row in records for t in row["labels"][1:]]
            expected=[t for r in rows if r["split"]==split for t in list(r["text"].encode("utf-8"))+[257]]
            self.assertEqual(labels,expected)

if __name__=="__main__":
    unittest.main()
