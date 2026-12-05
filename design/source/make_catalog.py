"""Build design/scenario-catalog.md from catalog_data.py and check it against the design doc.

Usage (from the project root):
  python3 design/source/make_catalog.py design/demo-website-design.md design/scenario-catalog.md design/source/counts.json
  python3 design/source/make_wireframes.py design/source/counts.json design/wireframes.svg
"""
import json
import re
import sys
from collections import Counter, OrderedDict

from catalog_data import (CATEGORIES, S, V2, V3_NEW, V3_STACK_OK, RELEASES_FIXED,
                          CHAOS, RUN_ALONE_REASON)

design_path, out_path, counts_path = sys.argv[1:4]

# ---------- keys defined in the design doc ----------
doc = open(design_path, encoding="utf-8").read()
defined = set(re.findall(r"^\| `((?!v\d)[a-z]+(?:\.[A-Za-z0-9]+)+)` \|", doc, flags=re.M))

problems = []
ids = [s[0] for s in S]
dupes = [i for i, c in Counter(ids).items() if c > 1]
if dupes:
    problems.append(f"duplicate ids: {dupes}")

def real_keys(keys):
    return [k for k in keys if not k.startswith(("+", "*", "page:"))]

for sid, _, keys, *_ in S:
    for k in real_keys(keys):
        if k not in defined:
            problems.append(f"{sid}: key {k} not in design doc")

# ---------- journeys ----------
def journeys_for(key):
    if key == "*":
        return ["all"]
    if key.startswith("page:/products"):
        return ["J05"]
    if key.startswith("+"):
        key = key[1:]
    rules = [
        (("app.nav.products", "app.megamenu"), ["J05"]),
        (("app.nav.deals",), ["J19"]),
        (("app.nav.help", "app.chatButton"), ["J18"]),
        (("app.search",), ["J04"]),
        (("app.cart", "app.toast"), ["J06", "J08"]),
        (("app.account", "app.logout"), ["J01"]),
        (("app.lang", "app.hamburger"), ["J20"]),
        (("app.cookie",), ["all"]),
        (("login.error",), ["J02"]),
        (("login.",), ["J01*"]),
        (("reg.",), ["J03"]),
        (("plp.",), ["J05"]),
        (("pdp.review",), ["J07"]),
        (("pdp.",), ["J06"]),
        (("cart.empty",), ["J09"]),
        (("cart.checkout",), ["J08", "J10", "J11"]),
        (("cart.",), ["J08"]),
        (("co.wallet", "wallet."), ["J11"]),
        (("co.pay", "pay."), ["J10"]),
        (("co.",), ["J10", "J11"]),
        (("order.",), ["J12"]),
        (("acct.order",), ["J14"]),
        (("acct.addr",), ["J15"]),
        (("acct.set", "acct.delete"), ["J16"]),
        (("acct.",), ["J13"]),
        (("admin.",), ["J17"]),
        (("help.",), ["J18"]),
        (("deals.",), ["J19"]),
        (("sys.404",), ["J19"]),
    ]
    for prefixes, js in rules:
        if key.startswith(prefixes):
            return js
    return ["—"]

def journeys(keys):
    out = []
    for k in keys:
        for j in journeys_for(k):
            if j not in out:
                out.append(j)
    if "all" in out:
        return "all"
    return ", ".join(out)

# ---------- releases ----------
by_id = {s[0]: s for s in S}

def conflicts(id_list, allowed_pairs=frozenset()):
    seen = {}
    found = []
    for sid in id_list:
        for k in real_keys(by_id[sid][2]):
            if k in seen and (seen[k], sid) not in allowed_pairs:
                found.append((seen[k], sid, k))
            seen.setdefault(k, sid)
    return found

for name, lst in [("v2", V2), ("v3 new wave", V3_NEW)]:
    for a, b, k in conflicts(lst, V3_STACK_OK if name.startswith("v3") else frozenset()):
        problems.append(f"{name}: {a} and {b} both change {k}")
for name, lst in RELEASES_FIXED.items():
    for a, b, k in conflicts(lst):
        problems.append(f"{name}: {a} and {b} both change {k}")
for sid in V2 + V3_NEW + sum(RELEASES_FIXED.values(), []):
    if sid not in by_id:
        problems.append(f"release lists unknown id {sid}")

v2_keys = {}
for sid in V2:
    for k in real_keys(by_id[sid][2]):
        v2_keys[k] = sid
v3_stacks = {}
for sid in V3_NEW:
    on = sorted({v2_keys[k] for k in real_keys(by_id[sid][2]) if k in v2_keys})
    if on:
        v3_stacks[sid] = on

chaos = CHAOS
for a, b, k in conflicts(chaos):
    problems.append(f"chaos: {a} and {b} both change {k}")

releases = OrderedDict()
releases["v1.1"] = RELEASES_FIXED["v1.1"]
releases["v2"] = V2
releases["v3"] = V2 + V3_NEW
releases["copy"] = RELEASES_FIXED["copy"]
releases["redesign"] = RELEASES_FIXED["redesign"]
releases["chaos"] = chaos
releases["de"] = RELEASES_FIXED["de"]
releases["mobile"] = RELEASES_FIXED["mobile"]
releases["outage"] = RELEASES_FIXED["outage"]

in_release = set(sum(releases.values(), []))
solo = [s[0] for s in S if s[0] not in in_release and not s[0].startswith("K")]

# ---------- expected-result groups ----------
GROUPS = [
    ("Heal", {"HEAL", "HEAL→FAIL"}),
    ("Hold back", {"FAIL", "RISKY", "ASK-AI", "UNSUPPORTED", "NO-BASELINE"}),
    ("Classify", {"TIMING", "NETWORK", "ENV", "FLAKY", "BLOCKED"}),
    ("Catch silent", {"SILENT", "WARN"}),
    ("Control", {"PASS"}),
    ("Engine check", {"CHECK"}),
]
ALL_CODES = set().union(*[g[1] for g in GROUPS])
for s in S:
    if s[4] not in ALL_CODES:
        problems.append(f"{s[0]}: unknown expected code {s[4]}")

def group_of(code):
    for name, codes in GROUPS:
        if code in codes:
            return name
    return "?"

def group_counts(id_list):
    c = Counter(group_of(by_id[i][4]) for i in id_list)
    return [c.get(g[0], 0) for g in GROUPS]

# ---------- locator-style coverage ----------
STYLES = ["#id", ".class", "[attr]", "path", "xpath", "role", "text", "label", "placeholder",
          "alt", "title", "testid", "nth", "chain", "frame", "action"]
style_count = Counter()
for s in S:
    b = s[3]
    parts = [p.strip() for p in re.split(r",|\+", b)]
    hit = set()
    for p in parts:
        tok = p.split(" ")[0].strip("`")
        if tok == "all":
            hit |= set(STYLES) - {"frame", "action"}
        elif tok in STYLES:
            hit.add(tok)
        elif tok == "css":
            hit.add(".class")
        elif tok.startswith("selectOption"):
            hit.add("action")
    for h in hit:
        style_count[h] += 1

kc_all = set()
for s_ in S:
    kc_all |= set(real_keys(s_[2]))

# ---------- write markdown ----------
def fmt_keys(keys):
    out = []
    for k in keys:
        if k == "*":
            out.append("whole app")
        elif k.startswith("page:"):
            out.append(f"whole `{k[5:]}` page")
        elif k.startswith("+"):
            out.append(f"new: `{k[1:]}`")
        else:
            out.append(f"`{k}`")
    return ", ".join(out)

def cell(t):
    return (t or "—").replace("|", "\\|")

L = []
w = L.append
w("# ShopLab scenario catalog and answer key")
w("")
w("Generated by `source/make_catalog.py` from `source/catalog_data.py`. To change a scenario, edit the data file and regenerate; the badge counts in [wireframes.svg](wireframes.svg) come from the same data. The element keys are defined in [demo-website-design.md § 4](demo-website-design.md#4-pages-and-elements-v1). Design only; nothing is built yet.")
w("")
w(f"**{len(S)} scenarios** in {len(CATEGORIES)} groups. Each row is one switch, except the K rows, which are run-level engine checks built from other switches.")
w("")
w("## How to read a row")
w("")
w("| Column | Meaning |")
w("|---|---|")
w("| ID | Switch ID, used in `SHOPLAB_SWITCHES` and in the release lists |")
w("| What changes | From v1 to the switched version |")
w("| Element(s) | Element keys touched (`data-gt`). \"new:\" means the switch adds that element |")
w("| Breaks | Which locator styles stop working (legend below). \"—\" means none |")
w("| Expected | What a good engine does (legend below) |")
w("| Right / wrong answer | The answer key, including the traps |")
w("| Tests | Journeys affected (J01–J20, see the design doc § 5). `J01*` = J01 plus every journey that signs in first |")
w("| Ph | Build phase |")
w("")
w("### Expected results")
w("")
w("| Code | The engine should | Group |")
w("|---|---|---|")
legend = [
    ("PASS", "Nothing fails, so do nothing (a control case)"),
    ("HEAL", "Fix the locator with our matcher, pointing at the same element (same `data-gt`)"),
    ("HEAL→FAIL", "Fix the locator, but the test must still fail on a later check"),
    ("ASK-AI", "Our matcher must not decide. The AI step may try; the checker and a person decide"),
    ("FAIL", "Real failure. Must stay red; never heal"),
    ("RISKY", "Dangerous step. A fix may be proposed for review, never applied automatically"),
    ("SILENT", "The locator still finds an element, but the wrong one. Catch it with the fingerprint"),
    ("WARN", "The test passes, but something changed that may hide a problem. Flag it"),
    ("TIMING", "Classify as a waiting or timing problem. No locator change"),
    ("BLOCKED", "Element found but covered or disabled. Classify; don't heal"),
    ("NETWORK", "Classify as a back-end, network or third-party failure"),
    ("ENV", "Test data, login session or environment changed. Classify; don't heal"),
    ("FLAKY", "Passes only sometimes. Classify as flaky"),
    ("UNSUPPORTED", "The engine can't see inside. Say so; don't guess"),
    ("NO-BASELINE", "The test never passed, so there is nothing to heal from"),
    ("CHECK", "Run-level engine check (K rows)"),
]
for code, text in legend:
    w(f"| `{code}` | {text} | {group_of(code)} |")
w("")
w("### Locator styles in the Breaks column")
w("")
w("| Code | Style | Code | Style |")
w("|---|---|---|---|")
st = [("#id", "CSS by id"), (".class", "CSS by class"), ("[attr]", "CSS by another attribute"),
      ("path", "CSS by structure (`>`, `nth-child`)"), ("xpath", "XPath"), ("role", "`getByRole`"),
      ("text", "`getByText`"), ("label", "`getByLabel`"), ("placeholder", "`getByPlaceholder`"),
      ("alt", "`getByAltText`"), ("title", "`getByTitle`"), ("testid", "`getByTestId`"),
      ("nth", "Position: `nth()`, `first()`"), ("chain", "Scoped or filtered locators"),
      ("frame", "`frameLocator`"), ("action", "The action itself must change"),
      ("all", "Every style"), ("—", "Nothing breaks")]
for i in range(0, len(st), 2):
    a, b = st[i], st[i + 1]
    w(f"| `{a[0]}` | {a[1]} | `{b[0]}` | {b[1]} |")
w("")

# summary
w("## Summary")
w("")
w("### By group and expected result")
w("")
w("| Group | " + " | ".join(g[0] for g in GROUPS) + " | Total |")
w("|---|" + "---:|" * (len(GROUPS) + 1))
tot = [0] * len(GROUPS)
for letter, title, _ in CATEGORIES:
    lst = [s[0] for s in S if s[0][0] == letter]
    gc = group_counts(lst)
    tot = [a + b for a, b in zip(tot, gc)]
    w(f"| [{letter}. {title}](#{letter.lower()}-{re.sub(r'[^a-z0-9 -]', '', title.lower()).replace(' ', '-')}) | " + " | ".join(str(x) if x else "·" for x in gc) + f" | {len(lst)} |")
w("| **Total** | " + " | ".join(f"**{x}**" for x in tot) + f" | **{len(S)}** |")
w("")
heal_like = tot[0]
hold_like = tot[1] + tot[2] + tot[3]
w(f"Scenarios where the right answer is **not** a heal (hold back, classify or catch silent): **{hold_like}**, against **{heal_like}** where a heal is right. The design keeps this ratio on purpose: proving the engine *doesn't* heal matters more than proving it does.")
w("")
w("### By build phase")
w("")
w("| Phase | Scenarios |")
w("|---|---:|")
pc = Counter(s[6] for s in S)
for p in ["P1", "P2", "P3"]:
    w(f"| {p} | {pc[p]} |")
w("")
w("### Coverage check: how many scenarios break each locator style")
w("")
w("This shows every style gets exercised. It comes from the design, not from measurement; running the six style projects will give the real numbers.")
w("")
w("| " + " | ".join(f"`{s}`" for s in STYLES) + " |")
w("|" + "---:|" * len(STYLES))
w("| " + " | ".join(str(style_count[s]) for s in STYLES) + " |")
w("")

# tables
for letter, title, intro in CATEGORIES:
    rows = [s for s in S if s[0][0] == letter]
    w(f"## {letter}. {title}")
    w("")
    w(intro)
    w("")
    w("| ID | What changes | Element(s) | Breaks | Expected | Right / wrong answer | Tests | Ph |")
    w("|---|---|---|---|---|---|---|---|")
    for sid, change, keys, breaks, exp, notes, ph in rows:
        w(f"| {sid} | {cell(change)} | {fmt_keys(keys)} | {cell(breaks)} | `{exp}` | {cell(notes)} | {journeys(keys)} | {ph} |")
    w("")

# releases
w("## Releases")
w("")
w("Every switch can also run alone (scenario mode). In a release, at most one switch changes each element, except where the release says the changes stack. Run 1 is always on `v1`, so fingerprints exist before any release is tested.")
w("")
w("| Release | Switches | " + " | ".join(g[0] for g in GROUPS[:5]) + " |")
w("|---|---:|" + "---:|" * 5)
for name, lst in releases.items():
    gc = group_counts(lst)[:5]
    w(f"| `{name}` | {len(lst)} | " + " | ".join(str(x) if x else "·" for x in gc) + " |")
w("")
w("Two more releases have no switch list of their own:")
w("- `rollback` is v1 again, with the approved v2 fixes still in place (K09).")
w("- `holdout-*` comes from the seeded random mutator at 5%, 10% and 20% of elements, and is used for final scoring only (K17).")
w("")
w("**v2**, the big training release (one switch per element):")
w("")
w(", ".join(V2))
w("")
w("**v3** = all of v2, plus this second wave:")
w("")
parts = []
for sid in V3_NEW:
    if sid in v3_stacks:
        parts.append(f"{sid} (stacks on {', '.join(v3_stacks[sid])})")
    else:
        parts.append(sid)
w(", ".join(parts))
w("")
w("A01 and A03 stack on each other as well as on T01; that is scenario K08.")
w("")
w("**chaos**: " + ", ".join(chaos) + ".")
w("")
w("Kept out of chaos because they break every journey and would hide the rest: " + ", ".join(RUN_ALONE_REASON) + ". The same goes for E02, which is release `outage`.")
w("")
for name in ["v1.1", "copy", "redesign", "de", "mobile", "outage"]:
    w(f"**{name}**: " + ", ".join(releases[name]) + ".")
    w("")
w(f"**Scenario mode only** ({len(solo)}; these conflict with a release member on the same element, or need a release of their own):")
w("")
w(", ".join(solo))
w("")
w("## Elements without a hand-written switch")
w("")
unused = sorted(defined - set(kc_all))
w(f"{len(unused)} of the {len(defined)} keyed elements have no hand-written switch. They are still needed by the journeys and as realistic neighbours and decoys, and the random mutator changes them in the `holdout-*` releases:")
w("")
w(", ".join(f"`{k}`" for k in unused))
w("")

open(out_path, "w", encoding="utf-8").write("\n".join(L) + "\n")

# per-key counts for the wireframes (switch rows only, K rows excluded)
kc = Counter()
for s in S:
    if s[0].startswith("K"):
        continue
    for k in real_keys(s[2]):
        kc[k] += 1
json.dump({"key_counts": kc, "defined": sorted(defined),
           "per_key_ids": {k: [s[0] for s in S if not s[0].startswith("K") and k in s[2]] for k in kc}},
          open(counts_path, "w"), indent=1)

print(f"scenarios={len(S)} defined_keys={len(defined)} keys_used={len(kc)}")
print("groups total:", dict(zip([g[0] for g in GROUPS], tot)))
print("phases:", dict(pc))
print("releases:", {k: len(v) for k, v in releases.items()})
print("solo:", len(solo))
print("unused defined keys:", sorted(defined - set(kc)))
print("PROBLEMS:" if problems else "no problems")
for p in problems:
    print("  ", p)
