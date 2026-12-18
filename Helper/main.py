from pathlib import Path
import pandas as pd

file_path = Path(__file__).resolve().parents[2] / "LogopedData" / "imports" / "exercises.xlsx"

xls = pd.ExcelFile(file_path)

unique_types = set()
unique_organs = set()
unique_sounds = set()

def normalize(value):
    if pd.isna(value):
        return ""
    return str(value).strip().lower()

for sheet in xls.sheet_names:
    df = pd.read_excel(xls, sheet_name=sheet)

    for _, row in df.iterrows():

        type_val = normalize(row.get("Type"))
        organ_val = normalize(row.get("Organ"))
        sounds_val = normalize(row.get("Sounds"))

        if type_val:
            for t in type_val.split(";"):
                t = t.strip()
                if t:
                    unique_types.add(t)

        if organ_val:
            for o in organ_val.split(";"):
                o = o.strip()
                if o:
                    unique_organs.add(o)

        if sounds_val:
            for s in sounds_val.split(";"):
                s = s.strip()
                if s:
                    unique_sounds.add(s)

print("\n=== UNIQUE TYPES ===")
for v in sorted(unique_types):
    print(v)

print("\n=== UNIQUE ORGANS ===")
for v in sorted(unique_organs):
    print(v)

print("\n=== UNIQUE SOUNDS ===")
for v in sorted(unique_sounds):
    print(v)
