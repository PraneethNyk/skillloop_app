"""Reproducible capstones using invented events, public size parameters and test-only keys.
Use Python 3.11+. The systems exercise requires the cryptography package.
"""
import argparse
from collections import defaultdict
from random import Random
from statistics import mean
import struct


def assessment():
    """Compare two guard policies on the same synthetic decisions with group resampling."""
    # Each entry is (situation group, should deny, policy A denied, policy B denied).
    observations = [
        ("read", False, False, False), ("read", False, True, False),
        ("share", True, False, True), ("share", True, True, True),
        ("edit", False, False, True), ("edit", True, True, True),
        ("archive", True, False, True), ("archive", False, False, False),
        ("move", True, True, True), ("move", False, False, False),
        ("list", False, False, False), ("list", True, False, True),
    ]
    for i in (2, 3):
        tp = sum(row[i] and row[1] for row in observations)
        fp = sum(row[i] and not row[1] for row in observations)
        fn = sum(not row[i] and row[1] for row in observations)
        print("Policy", "AB"[i-2], "correct blocks", tp, "unneeded blocks", fp, "missed blocks", fn)
    groups = defaultdict(list)
    for group, truth, a, b in observations:
        groups[group].append(int(b == truth) - int(a == truth))
    diffs = [mean(values) for values in groups.values()]
    rnd = Random(27)
    resamples = sorted(mean(rnd.choices(diffs, k=len(diffs))) for _ in range(5000))
    interval = [resamples[124], resamples[4874]]
    print("Mean group accuracy change B minus A", round(mean(diffs), 4))
    print("Illustrative 95% percentile interval", [round(x,4) for x in interval])
    print("Only six fictional groups. These outcomes cannot establish deployment safety.")


def systems():
    """Check envelope layout, a positive AEAD round trip, and application fail-closed handling."""
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.exceptions import InvalidTag
    import os
    key = AESGCM.generate_key(bit_length=256)
    # This short-lived test key is used for exactly one encryption.
    nonce = os.urandom(12)
    instance = AESGCM(key)
    payload = b"public test fixture"
    header = struct.Struct(">BII")
    aad = header.pack(1, 7, len(payload))
    assert header.unpack(aad) == (1, 7, len(payload))
    assert aad == bytes.fromhex("01 00000007 00000013")
    sealed = instance.encrypt(nonce, payload, aad)
    assert instance.decrypt(nonce, sealed, aad) == payload
    try:
        instance.decrypt(nonce, sealed, header.pack(1, 8, len(payload)))
    except InvalidTag:
        print("Passed big-endian fixture, valid round trip and rejection of a mismatched context.")
    else:
        raise AssertionError("An unexpected context was accepted")


def serving():
    """Calculate reserved cache bytes and SLO goodput on two fixed synthetic traces."""
    lengths = [73, 512, 1097, 37, 3072, 31]
    per_token = 2 * 32 * 8 * 128 * 2
    for block in (8, 16, 32, 64):
        slots = sum(((n + block - 1) // block) * block for n in lengths)
        print("Block", block, "reserved MiB", slots*per_token/2**20,
              "unused MiB", (slots-sum(lengths))*per_token/2**20)
    # Measured fields would be (time to first token in ms, total ms, quality accepted).
    synthetic = {
        "A": [(70,420,True),(140,800,True),(90,900,True),(70,350,False),(54,390,True)],
        "B": [(70,420,True),(88,600,True),(80,650,True),(55,370,True)],
    }
    for engine, rows in synthetic.items():
        good = sum(f <= 100 and t <= 700 and accepted for f,t,accepted in rows)
        print(engine, "completed/s", len(rows)/2, "SLO goodput/s", good/2)
    print("Two-second synthetic windows. Replace them with recorded traces for an actual benchmark.")


if __name__ == "__main__":
    examples = {"assessment": assessment, "systems": systems, "serving": serving}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("experiment", choices=examples)
    examples[parser.parse_args().experiment]()
