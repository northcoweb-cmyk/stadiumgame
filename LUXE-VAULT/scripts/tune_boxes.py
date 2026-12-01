"""Optional helper: rebuild the `boxes` section of src/data/economy.json from value-band rules
and print each box's expected value. Usage (from the project root):
  python3 scripts/tune_boxes.py src/data/watches.json src/data/economy.json merge
Each tier is (rarity, chance %, min value, max value); the pool is every catalog watch of that
rarity within the value range. Edit the BOXES table, rerun, then run `npm test`.
"""
import json, sys
cat = json.load(open(sys.argv[1]))["watches"]
OUT = sys.argv[2]
V = {w["id"]: w["marketValue"] for w in cat}
R = {w["id"]: w["rarity"] for w in cat}

def pool(rarity, lo=0, hi=1e12):
    return sorted([w["id"] for w in cat if w["rarity"] == rarity and lo <= w["marketValue"] < hi], key=lambda i: V[i])

# (id, name, price, tagline, finish, [(rarity, chance, lo, hi)])
BOXES = [
 ("starter", "Starter", 250, "Every collection starts somewhere.",
  {"base": "linear-gradient(180deg,#2b2724,#171513)", "accent": "#bfb6a5", "trim": "#8d8576", "label": "STARTER"},
  [("common", 98.4, 0, 400), ("uncommon", 1.5, 0, 4000), ("rare", 0.1, 0, 12000)]),
 ("classic", "Classic", 750, "Honest movements, timeless designs.",
  {"base": "linear-gradient(180deg,#4a2c1a,#26160c)", "accent": "#d8b27a", "trim": "#9a7445", "label": "CLASSIC"},
  [("common", 88.7, 100, 600), ("uncommon", 11.0, 0, 4500), ("rare", 0.3, 0, 12000)]),
 ("luxury", "Luxury", 2500, "Swiss icons and Japanese artistry.",
  {"base": "linear-gradient(180deg,#14233a,#0a1220)", "accent": "#d9c18f", "trim": "#a88b56", "label": "LUXURY"},
  [("common", 59.3, 400, 2500), ("uncommon", 39.0, 0, 4000), ("rare", 1.5, 8000, 12500), ("epic", 0.2, 0, 26000)]),
 ("premium", "Premium", 7500, "The crown, the moon and the sea.",
  {"base": "linear-gradient(180deg,#123126,#081a13)", "accent": "#e2c98f", "trim": "#b2914f", "label": "PREMIUM"},
  [("uncommon", 82.7, 0, 8000), ("rare", 14.0, 0, 14000), ("epic", 3.0, 0, 35000), ("legendary", 0.3, 0, 100000)]),
 ("elite", "Elite", 15000, "Steel sports legends.",
  {"base": "linear-gradient(180deg,#3a3d42,#1b1d20)", "accent": "#f0e3c2", "trim": "#b8ad97", "label": "ELITE"},
  [("uncommon", 28.0, 5000, 8000), ("rare", 61.0, 0, 20000), ("epic", 10.0, 0, 40000), ("legendary", 1.0, 0, 120000)]),
 ("royal", "Royal", 35000, "Precious metals and haute horlogerie.",
  {"base": "linear-gradient(180deg,#4a1220,#22070e)", "accent": "#f1d9a0", "trim": "#c39a52", "label": "ROYAL"},
  [("rare", 38.6, 0, 20000), ("epic", 54.0, 0, 60000), ("legendary", 7.0, 0, 200000), ("grail", 0.4, 0, 1e12)]),
 ("grail", "Grail", 75000, "The watches collectors dream about.",
  {"base": "linear-gradient(180deg,#1c1612,#0b0806)", "accent": "#f3dca4", "trim": "#d1a85a", "label": "GRAIL"},
  [("epic", 64.0, 0, 60000), ("legendary", 32.0, 0, 200000), ("grail", 4.0, 0, 1e12)]),
 ("billionaire", "Billionaire", 150000, "Only the impossible.",
  {"base": "linear-gradient(180deg,#e9e4da,#9c968b)", "accent": "#fff4d6", "trim": "#c9a96e", "label": "BILLIONAIRE"},
  [("epic", 8.0, 25000, 60000), ("legendary", 70.0, 0, 200000), ("grail", 22.0, 0, 1e12)]),
]

boxes = []
for bid, name, price, tag, finish, tiers in BOXES:
    drops = []
    for rarity, chance, lo, hi in tiers:
        ids = pool(rarity, lo, hi)
        # merge into existing tier of the same rarity (keep one tier per rarity)
        ex = next((d for d in drops if d["rarity"] == rarity), None)
        if ex:
            raise SystemExit(f"duplicate rarity tier in {bid}")
        drops.append({"rarity": rarity, "chance": chance, "watches": ids})
    order = ["common", "uncommon", "rare", "epic", "legendary", "grail"]
    drops.sort(key=lambda d: order.index(d["rarity"]))
    s = sum(d["chance"] for d in drops)
    ev = sum(d["chance"] / s * sum(V[i] for i in d["watches"]) / len(d["watches"]) for d in drops)
    print(f"{name:12s} price {price:>7} EV {ev:>10.0f} ratio {ev/price:.3f} sum {s:.2f} tiers " + ", ".join(f"{d['rarity']}:{len(d['watches'])}" for d in drops))
    boxes.append({"id": bid, "name": name, "price": price, "tagline": tag, "finish": finish, "drops": drops})

econ = json.load(open(OUT)) if len(sys.argv) > 3 else {}
econ["boxes"] = boxes
json.dump(econ, open(OUT, "w"), indent=1, ensure_ascii=False)
