#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""validate_bravo_xml.py - generic sanity checks for Bravo layout/datasource XML files.

Usage:
    python validate_bravo_xml.py <folder-or-file> [more ...] [--tree]

Checks:
  * UTF-8 (no BOM), well-formed XML
  * leaf text nodes have no leading/trailing whitespace
  * <Styles> precedes <Cols> when both exist
  * TextAlign enum compatibility per control family (labels vs inputs vs grids vs BravoDataLabel)
  * duplicate control names under the same <Controls> block
  * suspicious grid Row_1 height (< 22)
  * every referenced <Eval_X /> (defined elsewhere in the scanned set) has a definition
  * optional --tree prints the datasource ChildTable tree (best effort)

This validator is a starting point - extend with task-specific assertions.
Exit code 1 if any hard error is found.
"""
import io
import os
import re
import sys
import xml.etree.ElementTree as ET

LABEL_CLASSES = {"BravoLabel", "BravoAutoLabel", "BravoDataLabel"}
INPUT_CLASSES = {
    "BravoTextBox", "BravoDateInputBox", "BravoNumericInputBox", "BravoQuantityInputBox",
    "BravoLookupBox", "BravoKeyInputBox", "BravoOptionControl", "BravoBarCodeInputBox",
    "BravoBarCodeBox", "BravoCheckBox", "BravoRichTextBox", "BravoPassCodeReader", "BravoDocInputBox",
}
NINE_DIRS = {
    "TopLeft", "TopCenter", "TopRight", "MiddleLeft", "MiddleCenter", "MiddleRight",
    "BottomLeft", "BottomCenter", "BottomRight",
}
THREE = {"Left", "Center", "Right"}
SKIP_LEAF_TRIM_TAGS = {"Text", "Caption"}  # still checked but reported as warning


def local_name(tag):
    return tag.split("}")[-1] if "}" in tag else tag


def iter_elements(root):
    for el in root.iter():
        yield el


def check_text_align(root, path, errors, warnings):
    for el in iter_elements(root):
        tag = local_name(el.tag)
        cls = None
        for c in list(el):
            if local_name(c.tag) == "ClassName" and (c.text or "").strip():
                cls = (c.text or "").strip()
                break
        if tag == "TextAlign":
            val = (el.text or "").strip()
            parent_cls = cls
            # find parent via lookup map not stored; use enclosing heuristic from next pass
        # handled in walk_controls below

    def walk(node, inherited_class=None):
        cls = inherited_class
        for c in list(node):
            if local_name(c.tag) == "ClassName" and (c.text or "").strip():
                cls = (c.text or "").strip()
                break
        if local_name(node.tag) == "TextAlign":
            val = (node.text or "").strip()
            if val:
                if cls == "BravoDataLabel":
                    errors.append(f"{path}: TextAlign '{val}' on BravoDataLabel (omit TextAlign; only 9 directions accepted and Left/Center/Right crashes)")
                elif cls in LABEL_CLASSES:
                    if val not in NINE_DIRS:
                        errors.append(f"{path}: TextAlign '{val}' on {cls} (labels accept only 9 directions)")
                elif cls in INPUT_CLASSES:
                    if val not in THREE:
                        errors.append(f"{path}: TextAlign '{val}' on {cls} (inputs accept Left|Center|Right)")
                else:
                    if val not in NINE_DIRS and val not in THREE:
                        warnings.append(f"{path}: TextAlign '{val}' on unknown class {cls!r}")
        # style strings with 9-dir TextAlign on input controls are invalid
        if local_name(node.tag) == "Style" and cls in INPUT_CLASSES:
            txt = node.text or ""
            if re.search(r"TextAlign\s*:\s*(" + "|".join(NINE_DIRS) + r")", txt):
                errors.append(f"{path}: Style TextAlign 9-direction on input control {cls}: {txt[:80]!r}")
        for c in list(node):
            walk(c, cls)

    walk(root)


def leaf_whitespace_issues(text):
    issues = []
    for m in re.finditer(r">([^<>]+)<", text):
        val = m.group(1)
        if val.strip() and val != val.strip():
            issues.append(val[:60])
    return issues


def check_control_duplicates(root, path, errors):
    for el in iter_elements(root):
        if local_name(el.tag) == "Controls":
            seen = set()
            for c in list(el):
                name = local_name(c.tag)
                if name in seen:
                    errors.append(f"{path}: duplicate control name '{name}' in <Controls>")
                seen.add(name)


def check_styles_order(root, path, errors):
    for el in iter_elements(root):
        tags = [local_name(c.tag) for c in list(el)]
        if "Styles" in tags and "Cols" in tags:
            if tags.index("Styles") > tags.index("Cols"):
                errors.append(f"{path}: <Styles> must appear BEFORE <Cols> in <{local_name(el.tag)}>")


def check_grid_row1(root, path, warnings):
    # Item Row_1 data height warning (heuristic: <Row_1><Height>N</Height></Row_1> where Parent is container not a column)
    for el in iter_elements(root):
        if local_name(el.tag) == "Row_1":
            h = None
            for c in list(el):
                if local_name(c.tag) == "Height":
                    try:
                        h = float((c.text or "").strip())
                    except ValueError:
                        pass
            if h is not None and h < 22:
                warnings.append(f"{path}: Row_1 height {h} < 22 may clip cell editors (keep >=22 or omit Row_1 in Rows)")


def collect_evals(roots):
    used = set()
    defined = set()
    for path, root in roots:
        for el in iter_elements(root):
            tag = local_name(el.tag)
            if tag.startswith("Eval_"):
                children = list(el)
                text = (el.text or "").strip()
                if children:
                    defined.add(tag)
                else:
                    used.add((tag, path))
    return used, defined


def print_ds_tree(root, path):
    for tc in iter_elements(root):
        if local_name(tc.tag) == "TableCollection":
            def walk_tbl(tbl, depth=0):
                name = alias = None
                for c in list(tbl):
                    if local_name(c.tag) == "Name" and (c.text or "").strip():
                        name = c.text.strip()
                    if local_name(c.tag) == "Alias" and (c.text or "").strip():
                        alias = c.text.strip()
                    if local_name(c.tag) == "ChildCollection":
                        for ch in list(c):
                            print("  " * depth + f"{local_name(tbl.tag)}[{alias}] (<- {name})")
                            print("  " * (depth + 1) + f"{local_name(ch.tag)} alias={ch.findtext('Alias')} name={ch.findtext('Name')}")
                            walk_tbl(ch, depth + 2)
                if depth == 0:
                    pass
            for c in list(tc):
                print(f"{local_name(tc.tag)}: {local_name(c.tag)} alias={c.findtext('Alias')} name={c.findtext('Name')}")
                walk_tbl(c, 1)


def validate_file(f, errors, warnings, roots_out):
    raw = open(f, "rb").read()
    if raw.startswith(b"\xef\xbb\xbf"):
        errors.append(f"{f}: UTF-8 BOM detected (remove BOM)")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as e:
        errors.append(f"{f}: not valid UTF-8: {e}")
        return
    try:
        root = ET.fromstring(text)
    except ET.ParseError as e:
        errors.append(f"{f}: XML not well-formed: {e}")
        return
    # Strip XML comments before the leaf-whitespace heuristic (comments may contain '>' or formatting).
    scan_text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    for bad in leaf_whitespace_issues(scan_text)[:20]:
        errors.append(f"{f}: leaf text has leading/trailing whitespace: {bad!r}")
    check_text_align(root, f, errors, warnings)
    check_control_duplicates(root, f, errors)
    check_styles_order(root, f, errors)
    check_grid_row1(root, f, warnings)
    roots_out.append((f, root))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    show_tree = "--tree" in sys.argv
    files = []
    for a in args:
        if os.path.isdir(a):
            for name in sorted(os.listdir(a)):
                if name.lower().endswith(".xml") and not name.startswith("_"):
                    files.append(os.path.join(a, name))
        elif os.path.isfile(a):
            files.append(a)
    if not files:
        print("No XML files found.")
        sys.exit(1)

    errors, warnings, roots = [], [], []
    for f in files:
        validate_file(f, errors, warnings, roots)

    used, defined = collect_evals(roots)
    for tag, path in sorted(used):
        if tag not in defined:
            errors.append(f"{path}: referenced <{tag} /> has no definition in scanned XML files")

    for f, root in roots:
        if show_tree:
            print(f"--- tree: {f}")
            print_ds_tree(root, f)

    for w in warnings:
        print("WARNING:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"\nChecked {len(files)} file(s): {len(errors)} error(s), {len(warnings)} warning(s)")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
