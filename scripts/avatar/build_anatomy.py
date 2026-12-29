#!/usr/bin/env python3
"""Prépare le corps anatomique des avatars (outil HORS LIGNE, jamais exécuté par le jeu).

Sources, toutes en CC0 1.0 (domaine public) :
  - MPFB2 / MakeHuman : maillage de base hm08, cibles de forme, squelette, poids (libérés en CC0 en septembre 2020) ;
  - MakeHuman « system assets » : pantalon (male_casualsuit04), haut à manches longues (male_casualsuit02),
    chaussures (shoes02), texture de peau (middleage_caucasian_male_bare).
Elles se trouvent dans les paquets publics « anny » (PyPI, dossier anny/data/mpfb2) et « ara3d-data » (npm).

Étapes : 4 morphologies -> tête légèrement agrandie, doigts détendus -> vêtements ajustés à chaque morphologie ->
poids de peau ramenés à nos os -> coordonnées le long des membres (pour couper une manche ou un short n'importe où) ->
ombres de contact -> 3 niveaux de détail -> fichier binaire compact encodé en base64 dans un module JS.

  python3 scripts/avatar/build_anatomy.py --mpfb <.../mpfb2> --assets <.../ara3d-data/assets> --out src/three/visual/avatar
Dépendances de l'outil : numpy, trimesh, embreex, meshoptimizer, pillow.
"""
import argparse, base64, gzip, json, os, struct
import numpy as np

H0 = 1.80            # taille du modèle de référence (m)
HEAD_K = 1.10        # tête un peu plus grande que nature : visages lisibles à distance
Q = 17000.0          # pas de quantification des positions (0,06 mm ; 1,80 m tient dans un entier 16 bits)
BONES = ["hips", "spine", "chest", "neck", "head", "thighL", "shinL", "footL", "thighR", "shinR", "footR",
         "upperArmL", "forearmL", "handL", "upperArmR", "forearmR", "handR",
         "eyeL", "eyeR", "lidL", "lidR", "browL", "browR", "jaw", "lipL", "lipR"]
B = {n: i for i, n in enumerate(BONES)}
YOUNG = "macrodetails/universal-male-young-"
BUILDS = {
    "normal": [(YOUNG + "averagemuscle-averageweight", .6), (YOUNG + "maxmuscle-averageweight", .4)],
    "slim": [(YOUNG + "averagemuscle-averageweight", .45), (YOUNG + "averagemuscle-minweight", .55)],
    "athletic": [(YOUNG + "maxmuscle-averageweight", 1), ("macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions", .7)],
    "stocky": [(YOUNG + "maxmuscle-maxweight", .5), (YOUNG + "averagemuscle-maxweight", .35), (YOUNG + "maxmuscle-averageweight", .15)],
}
both = lambda n, w: [(n.replace("*", "l"), w), (n.replace("*", "r"), w)]
# Options de personnalisation du visage -> mélange de cibles MakeHuman
FIELDS = {
    "face:oval": [("head/head-oval", .7)],
    "face:square": [("head/head-square", .8), ("chin/chin-width-incr", .6)],
    "face:round": [("head/head-round", .9), ("head/head-fat-incr", .45), *both("cheek/*-cheek-volume-incr", .5)],
    "face:long": [("head/head-scale-vert-incr", .45), ("head/head-rectangular", .35), ("chin/chin-height-incr", .3)],
    "face:diamond": [("head/head-diamond", .9), *both("cheek/*-cheek-bones-incr", .7)],
    "face:heart": [("head/head-invertedtriangular", .9), ("chin/chin-width-decr", .5), ("chin/chin-triangle", .3)],
    "face:chiseled": [("head/head-rectangular", .7), *both("cheek/*-cheek-bones-incr", .9), *both("cheek/*-cheek-volume-decr", .5), ("chin/chin-prominent-incr", .4), ("chin/chin-cleft-incr", .5)],
    "face:triangle": [("head/head-triangular", .9), ("chin/chin-width-incr", .4)],
    "eye:round": [*both("eyes/*-eye-height1-incr", .55), *both("eyes/*-eye-height2-incr", .65), *both("eyes/*-eye-height3-incr", .55)],
    "eye:narrow": [*both("eyes/*-eye-height1-decr", .5), *both("eyes/*-eye-height2-decr", .55), *both("eyes/*-eye-height3-decr", .5)],
    "eye:hooded": [*both("eyes/*-eye-eyefold-down", .9), *both("eyes/*-eye-eyefold-convex", .7), *both("eyes/*-eye-height2-decr", .25)],
    "eye:deep_set": [*both("eyes/*-eye-push1-in", .7), *both("eyes/*-eye-push2-in", .7), ("eyebrows/eyebrows-trans-forward", .5)],
    "eye:droopy": [*both("eyes/*-eye-corner2-down", .9), *both("eyes/*-eye-eyefold-angle-down", .6)],
    "eye:upturned": [*both("eyes/*-eye-corner2-up", .9), *both("eyes/*-eye-eyefold-angle-up", .4)],
    "eye:monolid": [*both("eyes/*-eye-epicanthus-in", .9), *both("eyes/*-eye-eyefold-convex", .6), *both("eyes/*-eye-height2-decr", .35), *both("eyes/*-eye-push1-out", .3)],
    "eye:wide_set": both("eyes/*-eye-trans-out", .55),
    "eye:close_set": both("eyes/*-eye-trans-in", .5),
    "eye:intense": [*both("eyes/*-eye-eyefold-angle-down", .7), *both("eyes/*-eye-height1-decr", .35), *both("eyes/*-eye-push2-in", .4)],
    "nose:broad": [("nose/nose-scale-horiz-incr", .7), ("nose/nose-nostrils-width-incr", .6), ("nose/nose-width3-incr", .4)],
    "nose:aquiline": [("nose/nose-curve-convex", .8), ("nose/nose-hump-incr", .5), ("nose/nose-point-down", .5)],
    "nose:button": [("nose/nose-point-up", .8), ("nose/nose-scale-vert-decr", .5), ("nose/nose-curve-concave", .6), ("nose/nose-volume-incr", .2)],
    "nose:boxer": [("nose/nose-width1-incr", .7), ("nose/nose-width2-incr", .7), ("nose/nose-compression-compress", .5), ("nose/nose-greek-decr", .5), ("nose/nose-trans-in", .35)],
    "nose:roman": [("nose/nose-hump-incr", .9), ("nose/nose-greek-incr", .5), ("nose/nose-scale-depth-incr", .4)],
    "nose:pointed": [("nose/nose-point-width-decr", .8), ("nose/nose-scale-depth-incr", .6), ("nose/nose-width3-decr", .5)],
    # variations discrètes propres à chaque personnage
    "var:lips": [("mouth/mouth-lowerlip-volume-incr", .8), ("mouth/mouth-upperlip-volume-incr", .8), ("mouth/mouth-lowerlip-height-incr", .5), ("mouth/mouth-upperlip-height-incr", .5)],
    "var:mouth": [("mouth/mouth-scale-horiz-incr", .8)],
    "var:ears": [*both("ears/*-ear-scale-incr", .6), *both("ears/*-ear-wing-incr", .6)],
    "var:chin": [("chin/chin-height-incr", .5), ("chin/chin-prominent-incr", .5)],
    "var:cheeks": [*both("cheek/*-cheek-volume-incr", .7), ("head/head-fat-incr", .25)],
    "var:ridge": [("eyebrows/eyebrows-trans-forward", .7), ("forehead/forehead-nubian-decr", .4)],
}
OLD = [("macrodetails/universal-male-old-averagemuscle-averageweight", .75), (YOUNG + "averagemuscle-averageweight", -.75)]


class MakeHuman:
    def __init__(self, d):
        self.d, V, T, F, FT, G, g = d, [], [], [], [], [], None
        for l in open(d + "/3dobjs/base.obj"):
            if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
            elif l.startswith("vt "): T.append([float(x) for x in l.split()[1:3]])
            elif l.startswith("g "): g = l.split()[1]
            elif l.startswith("f "):
                q = [c.split("/") for c in l.split()[1:]]
                f = [int(c[0]) - 1 for c in q]; t = [int(c[1]) - 1 for c in q]
                if len(f) == 3: f.append(f[2]); t.append(t[2])
                F.append(f); FT.append(t); G.append(g)
        self.V, self.T, self.F, self.FT, self.G, self.tc = np.array(V), np.array(T), np.array(F), np.array(FT), np.array(G), {}
        W = json.load(open(d + "/rigs/standard/weights.default.json"))["weights"]
        self.W = {b: ([int(i) for i, _ in v], [float(w) for _, w in v]) for b, v in W.items()}

    def target(self, n):
        if n not in self.tc:
            d = np.zeros_like(self.V)
            for l in gzip.open(f"{self.d}/targets/{n}.target.gz", "rt"):
                a = l.split()
                if a and a[0] != "#" and not a[0].startswith("#"): d[int(a[0])] = [float(x) for x in a[1:4]]
            self.tc[n] = d
        return self.tc[n]

    def mix(self, items):
        d = np.zeros_like(self.V)
        for n, w in items: d += self.target(n) * w
        return d

    def group(self, g): return np.unique(self.F[self.G == g])
    def joint(self, V, n): return V[self.group("joint-" + n)].mean(0)


def rot(axis, a):
    x, y, z = axis / np.linalg.norm(axis); c, s, t = np.cos(a), np.sin(a), 1 - np.cos(a)
    return np.array([[t*x*x+c, t*x*y-s*z, t*x*z+s*y], [t*x*y+s*z, t*y*y+c, t*y*z-s*x], [t*x*z-s*y, t*y*z+s*x, t*z*z+c]])


def relax_fingers(mh, V):
    """Doigts légèrement fléchis (main au repos) : rotations successives autour des articulations."""
    V = V.copy()
    for s, S in (("l", ".L"), ("r", ".R")):
        J = lambda n: mh.joint(V, f"{s}-{n}")
        nrm = np.cross(J("finger-2-1") - J("finger-5-1"), J("finger-3-1") - J("hand"))
        if s == "r": nrm = -nrm
        for f in range(5, 0, -1):
            angs = {1: (.12, .22, .2)}.get(f, (.34 + .05 * (f - 2), .46 + .04 * (f - 2), .28))
            for k in (3, 2, 1):  # du bout vers la base : chaque pli entraîne les phalanges suivantes
                p, q = mh.joint(V, f"{s}-finger-{f}-{k}"), mh.joint(V, f"{s}-finger-{f}-{k+1}")
                ax = np.cross(nrm, q - p)
                if f == 1: ax = np.cross(q - p, J("finger-5-1") - J("finger-2-1")) if k == 1 else ax
                w = np.zeros(len(V))
                for kk in range(k, 4):
                    ids, ww = mh.W[f"finger{f}-{kk}{S}"]; w[ids] += ww
                cubes = [mh.group(f"joint-{s}-finger-{f}-{kk}") for kk in range(k + 1, 5)]
                for c in cubes: w[c] = 1
                sgn = 1
                R = rot(ax, angs[k - 1] * sgn); moved = (V - p) @ R.T + p
                # sens de flexion : vers la paume
                palm = -nrm / np.linalg.norm(nrm)
                if (((R @ (q - p)) - (q - p)) @ palm) < 0: moved = (V - p) @ rot(ax, -angs[k - 1]).T + p
                V += np.clip(w, 0, 1)[:, None] * (moved - V)
    return V


def quat(R):
    """Matrice de rotation -> quaternion (w, x, y, z)."""
    w = np.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2
    x, y, z = (np.sqrt(max(0, 1 + a)) / 2 for a in (R[0, 0] - R[1, 1] - R[2, 2], R[1, 1] - R[0, 0] - R[2, 2], R[2, 2] - R[0, 0] - R[1, 1]))
    return np.array([w, np.copysign(x, R[2, 1] - R[1, 2]), np.copysign(y, R[0, 2] - R[2, 0]), np.copysign(z, R[1, 0] - R[0, 1])])


def qmul(a, b):
    w1, x1, y1, z1 = np.moveaxis(a, -1, 0); w2, x2, y2, z2 = np.moveaxis(b, -1, 0)
    return np.stack([w1*w2-x1*x2-y1*y2-z1*z2, w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2], -1)


def align(a, b):
    """Plus petite rotation amenant la direction a sur b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-9 else rot(c, np.arctan2(s, a @ b))


DOWN = np.array([0, -1., 0])
class RestPose:
    """Passe de la pose en A de MakeHuman à la pose de repos du jeu : bras et jambes verticaux, paumes vers les cuisses.
    Mélange par quaternions duaux (le volume des épaules et des coudes est conservé)."""
    def __init__(self, mh, V, names):
        self.T, self.J = [None] * len(names), {}
        J = lambda n: mh.joint(V, n); I = (np.eye(3), np.zeros(3)); by = {}
        about = lambda R, p, base=I: (R @ base[0], R @ (base[1] - p) + p)
        ap = lambda T, x: T[0] @ x + T[1]
        for s, S in (("l", ".L"), ("r", ".R")):
            sh, el, wr = J(f"{s}-shoulder"), J(f"{s}-elbow"), J(f"{s}-hand")
            up = about(align(el - sh, DOWN), sh); el1, wr1 = ap(up, el), ap(up, wr)
            fo = about(align(wr1 - el1, DOWN), el1, up); wr2 = ap(fo, wr)
            mid = ap(fo, J(f"{s}-finger-3-1")); ha = about(align((mid - wr2) * [1, 1, .55], DOWN), wr2, fo)
            a, b = ap(ha, J(f"{s}-finger-2-1")), ap(ha, J(f"{s}-finger-5-1")); d = a - b  # index vers l'avant
            tw = -np.arctan2(d[0], d[2]); ax = np.array([0, 1., 0]); T = lambda k, base, p=wr2: about(rot(ax, tw * k), p, base)
            for n in ("upperarm01", "upperarm02"): by[n + S] = up
            by["lowerarm01" + S] = T(.25, fo); by["lowerarm02" + S] = T(.7, fo); by["*hand" + S] = T(1, ha)
            by["shoulder01" + S] = about(rot(np.array([0, 0, 1.]), (-.1 if s == "l" else .1)), J(f"{s}-clavicle"))
            hi, kn, an = J(f"{s}-upper-leg"), J(f"{s}-knee"), J(f"{s}-ankle")
            th = about(align(kn - hi, DOWN), hi); kn1, an1 = ap(th, kn), ap(th, an); sn = about(align(an1 - kn1, DOWN), kn1, th); an2 = ap(sn, an)
            for n in ("upperleg01", "upperleg02"): by[n + S] = th
            for n in ("lowerleg01", "lowerleg02"): by[n + S] = sn
            by["*foot" + S] = (np.eye(3), an2 - an)
            if s == "l": self.J = dict(upperArm=sh, forearm=el1, hand=wr2, thigh=hi, shin=kn1, foot=an2, toe=J("l-foot-1") + an2 - an)
        for i, n in enumerate(names):
            S = n[-2:]; b = n[:-2]
            T = by.get(n) or (by["*hand" + S] if b == "wrist" or b.startswith(("metacarpal", "finger")) else by["*foot" + S] if b == "foot" or b.startswith("toe") else I)
            self.T[i] = T
        self.q = np.array([quat(R) for R, _ in self.T]); self.d = .5 * qmul(np.concatenate([np.zeros((len(names), 1)), [t for _, t in self.T]], 1), self.q)

    def __call__(self, P, W):
        ref = self.q[W.argmax(1)]; sg = np.where(ref @ self.q.T < 0, -1, 1) * W; q, d = sg @ self.q, sg @ self.d
        n = np.linalg.norm(q, axis=1, keepdims=True); q, d = q / n, d / n; qc = q * [1, -1, -1, -1]
        t = 2 * qmul(d, qc)[:, 1:]; p = np.concatenate([np.zeros((len(P), 1)), P], 1)
        return qmul(qmul(q, p), qc)[:, 1:] + t


def load_proxy(p):
    b = gzip.open(p).read(); n = struct.unpack("<I", b[4:8])[0]
    h = json.loads(b[8:8 + n].decode().rstrip("\0 ")); o = 8 + n; o += (-o) % 4
    T = {"Uint32Array": "<u4", "Float32Array": "<f4", "Uint8Array": "u1", "Uint16Array": "<u2"}
    A = {a["name"]: np.frombuffer(b, T[a["type"]], a["length"], o + a["offset"]) for a in h["arrays"]}
    m = h["meta"]; nv = m["vertexCount"]; F, k = [], 0
    for s in map(int, A["faceSizes"]):
        f = [int(x) for x in A["faceVerts"][k:k + s]]; k += s
        F.append(f + [f[2]] if s == 3 else f)
    return {"refs": A["refs"].reshape(nv, 3), "w": A["weights"].reshape(nv, 3), "off": A["offsets"].reshape(nv, 3), "scale": m.get("scale"),
            "F": np.array(F), "del": A.get("deleteVerts", np.zeros(0, int))}


def fit_proxy(P, V, k):
    sc = np.array([abs(V[a][i] - V[b][i]) / d for i, (a, b, d) in enumerate(P["scale"])]) if P["scale"] else k
    return (V[P["refs"]] * P["w"][..., None]).sum(1) + P["off"] * sc


def components(F, n):
    par = np.arange(n)
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for f in F:
        r = find(f[0])
        for v in f[1:]: par[find(v)] = r
    return np.array([find(i) for i in range(n)])


def tris(F):
    a = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    return a[(a[:, 0] != a[:, 1]) & (a[:, 1] != a[:, 2]) & (a[:, 0] != a[:, 2])]


def subset(F, keep=None):
    ids, inv = np.unique(F, return_inverse=True)
    return ids, inv.reshape(F.shape)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--mpfb", required=True); ap.add_argument("--assets", required=True); ap.add_argument("--out", required=True)
    a = ap.parse_args(); mh = MakeHuman(a.mpfb)
    import trimesh, meshoptimizer as mo
    from PIL import Image
    prox = {k: load_proxy(f"{a.assets}/proxies/{f}.pack") for k, f in (("pants", "outfit_male_casualsuit04"), ("long", "outfit_male_casualsuit02"), ("shoe", "shoes_shoes02"))}

    # ── 1. Morphologies ──
    # visage de base neutre (mélange des trois jeux de proportions fournis), yeux légèrement agrandis pour rester lisibles de loin
    eth = [("macrodetails/african-male-young", .35), ("macrodetails/asian-male-young", .12), ("macrodetails/caucasian-male-young", .53), *both("eyes/*-eye-scale-incr", .45)]
    body = np.arange(13380); VB, JB, fields = {}, {}, {}
    raw = {k: mh.V + mh.mix(eth + v) for k, v in BUILDS.items()}
    def finish(V, ref=None):
        """Mise à l'échelle (1,80 m, semelles à y = 0), tête agrandie, doigts détendus."""
        r = V if ref is None else ref
        sole = fit_proxy(prox["shoe"], r, 1)[:, 1].min(); s = H0 / (r[body, 1].max() - sole)
        jn, jh = mh.joint(r, "neck"), mh.joint(r, "head")
        t = np.clip((r[:, 1] - jn[1]) / (jh[1] - jn[1]), 0, 1); t = (t * t * (3 - 2 * t))[:, None] * (HEAD_K - 1)
        hands = np.abs(r[:, 0]) > abs(mh.joint(r, "l-hand")[0]) * 1.0
        t[hands] = 0
        V = V + (V - jn) * t
        s2 = H0 / (H0 + (r[body, 1].max() - jn[1]) * (HEAD_K - 1) * s)
        z0 = (mh.joint(r, "l-upper-leg")[2] + mh.joint(r, "l-ankle")[2]) / 2
        return (V - [0, sole, z0]) * s * s2
    for k, V in raw.items():
        VB[k] = relax_fingers(mh, finish(V))
        J = {n: mh.joint(VB[k], m) for n, m in dict(hips="spine-4", spine="spine-3", chest="spine-2", neck="neck", head="head", thigh="l-upper-leg", shin="l-knee",
             foot="l-ankle", upperArm="l-shoulder", forearm="l-elbow", hand="l-hand", eye="l-eye", jaw="jaw", mouth="mouth", toe="l-foot-1").items()}
        r = VB[k][mh.group("helper-l-eye")]; J["eyeR"] = np.array([(r.max(0) - r.min(0)).max() / 2, 0, 0]); J["eye"] = (r.max(0) + r.min(0)) / 2
        J["top"] = np.array([0, VB[k][body, 1].max(), 0])
        JB[k] = J
    V0 = VB["normal"]; J0 = JB["normal"]
    names = list(mh.W); WF = np.zeros((len(mh.V), len(names)))
    for i, n in enumerate(names): WF[mh.W[n][0], i] = mh.W[n][1]
    WF[WF.sum(1) < 1e-6, names.index("head")] = 1; WF /= WF.sum(1, keepdims=True)
    ps = prox["shoe"]; wsh = np.clip((WF[ps["refs"]] * ps["w"][..., None]).sum(1), 0, None); wsh /= wsh.sum(1, keepdims=True)
    rest, dy = {k: RestPose(mh, VB[k], names) for k in BUILDS}, {}
    for k in BUILDS:
        dy[k] = rest[k](fit_proxy(ps, VB[k], 1), wsh)[:, 1].min()
        JB[k] = {n: (v if n == "eyeR" else v - [0, dy[k], 0]) for n, v in {**JB[k], **rest[k].J}.items()}
        print(k, {n: np.round(v, 3).tolist() for n, v in JB[k].items()})
    JR = JB["normal"]
    def field(items):
        return finish(raw["normal"] + mh.mix(items), raw["normal"]) - finish(raw["normal"])
    for k, items in FIELDS.items(): fields[k] = field(items)
    fields["age"] = field(OLD)

    # ── 2. Poids ramenés à nos os ──
    nV = len(mh.V); W = np.zeros((nV, len(BONES)))
    def bone_of(n):
        S = "L" if n.endswith(".L") else "R" if n.endswith(".R") else ""; b = n[:-2] if S else n
        if b in ("root", "pelvis", "spine05", "special01", "spine04"): return "hips"
        if b in ("spine03",): return "spine"
        if b in ("spine02", "spine01", "clavicle", "shoulder01", "breast"): return "chest"
        if b.startswith("neck"): return "neck"
        if b.startswith("upperleg"): return "thigh" + S
        if b.startswith("lowerleg"): return "shin" + S
        if b == "foot" or b.startswith("toe"): return "foot" + S
        if b.startswith("upperarm"): return "upperArm" + S
        if b.startswith("lowerarm"): return "forearm" + S
        if b == "wrist" or b.startswith("metacarpal") or b.startswith("finger"): return "hand" + S
        return "head"
    for n, (ids, w) in mh.W.items(): W[ids, B[bone_of(n)]] += w
    s = W.sum(1); W[s < 1e-6, B["head"]] = 1; W /= W.sum(1, keepdims=True)
    U = "expression/units/caucasian/"
    def face_w(name, bone, fn, mx=None):
        d = fn(mh.target(U + name)); w = np.clip(d / (mx or np.quantile(d[d > 1e-4], .985)), 0, 1); w = np.where(w < .04, 0, w)
        w = np.minimum(w, W[:, B["head"]]); W[:, B["head"]] -= w; W[:, B[bone]] += w
    left = mh.V[:, 0] >= 0
    for S, nm, side in (("L", "left", left), ("R", "right", ~left)):
        face_w(f"eye-{nm}-closure", "lid" + S, lambda d: np.maximum(0, -d[:, 1]))
    face_w("mouth-open", "jaw", lambda d: np.maximum(0, -d[:, 1]))
    for S, side in (("L", left), ("R", ~left)):
        face_w("mouth-corner-puller", "lip" + S, lambda d: np.linalg.norm(d, axis=1) * side * .75)
    for S, nm in (("L", "left"), ("R", "right")):
        face_w(f"eyebrows-{nm}-up", "brow" + S, lambda d: np.maximum(0, d[:, 1]))
    for S, g in (("L", "helper-l-eye"), ("R", "helper-r-eye")): W[mh.group(g)] = 0; W[mh.group(g), B["eye" + S]] = 1

    # ── 3. Coordonnées le long des membres (0 = épaule/hanche, 1 = coude/genou, 2 = poignet/cheville) ──
    def limb(P, a, b, c):
        L1, L2 = np.linalg.norm(b - a), np.linalg.norm(c - b); u, v = (b - a) / L1, (c - b) / L2
        t1, t2 = (P - a) @ u / L1, (P - b) @ v / L2; m = (u + v) / np.linalg.norm(u + v)
        return np.where((P - b) @ m < 0, np.minimum(t1, 1), 1 + np.maximum(t2, 0))
    def coords(P, w):
        X = np.array([-1, 1, 1.]); out = np.full((len(P), 2), -1.0)
        for S, m in (("L", 1), ("R", X)):
            side = P[:, 0] >= 0 if S == "L" else P[:, 0] < 0
            arm = limb(P, J0["upperArm"] * m, J0["forearm"] * m, J0["hand"] * m)
            wa = w[:, [B["upperArm" + S], B["forearm" + S], B["hand" + S]]].sum(1)
            lat = np.abs(P[:, 0]) - J0["upperArm"][0]
            ok = side & ((wa > .3) | ((lat > -.01) & (P[:, 1] > J0["upperArm"][1] - .16))); out[ok, 0] = arm[ok]
            leg = limb(P, J0["thigh"] * m, J0["shin"] * m, J0["foot"] * m); L = J0["thigh"][1] - J0["shin"][1]
            up = (J0["thigh"][1] - P[:, 1]) / L
            out[side, 1] = np.where(P[side, 1] > J0["thigh"][1] - .02, up[side], leg[side])
        out[:, 1][out[:, 0] > .3] = -1
        return out

    # ── 4. Maillages ──
    D = set(int(i) for i in prox["pants"]["del"]); Fb = mh.F[mh.G == "body"]; FTb = mh.FT[mh.G == "body"]
    cB = coords(V0, W); y = V0[:, 1]
    fmin = lambda f, v: v[f].min(1); fmax = lambda f, v: v[f].max(1)
    vis = np.array([sum(int(v) in D for v in f) for f in Fb])
    isHead = (fmin(Fb, y) > J0["neck"][1] - .10) & (np.abs(V0[Fb][:, :, 0]).max(1) < .15) & (fmax(Fb, cB[:, 0]) < .1)
    isHead &= (vis < 4) | (fmin(Fb, y) > J0["neck"][1] - .055)
    isArm = fmin(Fb, cB[:, 0]) > .12
    isLeg = (fmin(Fb, cB[:, 1]) > .3) & (fmax(Fb, cB[:, 1]) < 1.9) & ~isArm
    meshes = {}
    def add(name, ids, F, src=None, uv=None, lod=(1, .45, .16), err=(0, .01, .03), imp=None, pre=None):
        """ids : sommets du maillage source ; src : fonction morphologie -> positions ; pre : allègement préalable."""
        pos = {k: (src(k) if src else VB[k][ids]) for k in BUILDS}; w = W[ids] if src is None else src("w"); wf = WF[ids] if src is None else src("wf")
        C = coords(pos["normal"], w); pos = {k: rest[k](v, wf) - [0, dy[k], 0] for k, v in pos.items()}
        P = pos["normal"].astype(np.float32); T = tris(F).astype(np.uint32)
        if pre:
            Pi = P if imp is None else imp(P).astype(np.float32); dst = np.zeros(T.size, np.uint32)
            n = mo.simplify(dst, T.ravel(), np.ascontiguousarray(Pi), target_index_count=int(T.size * pre) // 3 * 3, target_error=.02)
            keep, T = np.unique(dst[:n], return_inverse=True); T = T.reshape(-1, 3).astype(np.uint32)
            pos = {k: v[keep] for k, v in pos.items()}; w = w[keep]; C = C[keep]; ids = np.asarray(ids)[keep]; P = P[keep]
            if uv is not None: uv = uv[keep]
        L = [T.ravel()]
        Pi = P if imp is None else imp(P).astype(np.float32)
        for r, e in list(zip(lod, err))[1:]:
            dst = np.zeros(T.size, np.uint32); n = mo.simplify(dst, T.ravel(), np.ascontiguousarray(Pi), target_index_count=int(T.size * r) // 3 * 3, target_error=e)
            L.append(dst[:n].copy())
        # raccord des normales : sommets confondus (coutures UV) -> même normale
        meshes[name] = dict(pos=pos, w=w, tri=L, c=C, uv=uv, ids=ids)
        print(f"{name}: {len(P)} sommets, triangles {[len(l)//3 for l in L]}")
    # tête : dédoublement des sommets aux coutures UV
    FH, FTH = Fb[isHead], FTb[isHead]; pair = FH.astype(np.int64) * 100000 + FTH; up, inv = np.unique(pair, return_inverse=True)
    hv, ht = up // 100000, up % 100000
    c0 = np.array([0, JR["eye"][1] - .03, JR["eye"][2]])
    def imp(P):  # visage (yeux, nez, bouche) préservé plus finement que le crâne et le cou
        d = np.linalg.norm((P - c0) / [.055, .075, .06], axis=1); return c0 + (P - c0) * (1 + 1.4 * np.exp(-d ** 2))[:, None]
    add("head", hv, inv.reshape(FH.shape), uv=mh.T[ht], lod=(1, .52, .2), err=(0, .02, .05), imp=imp, pre=.66)
    for n, m in (("arms", isArm), ("legs", isLeg)):
        ids, f = subset(Fb[m]); add(n, ids, f, lod=(1, .5, .2) if n == "arms" else (1, .5, .25), err=(0, .02, .05), pre=.42 if n == "arms" else None)
    Ft = mh.F[mh.G == "helper-tights"]; ids, f = subset(Ft); add("tights", ids, f, lod=(1, .5, .22), err=(0, .01, .03))
    for n, g in (("teeth", ("helper-upper-teeth", "helper-lower-teeth")), ("lash", ("helper-l-eyelashes-1", "helper-l-eyelashes-2", "helper-r-eyelashes-1", "helper-r-eyelashes-2"))):
        ids, f = subset(mh.F[np.isin(mh.G, g)]); add(n, ids, f, lod=(1, .5, .3), err=(0, .1, .3))
        if n == "teeth":
            low = np.isin(ids, mh.group("helper-lower-teeth")); w = np.zeros((len(ids), len(BONES))); w[~low, B["head"]] = 1; w[low, B["jaw"]] = 1; meshes[n]["w"] = w
    def garment(name, P, sel, lod):
        ids, f = subset(P["F"][sel]); wp = (W[P["refs"]] * P["w"][..., None]).sum(1); wp = np.clip(wp, 0, None)
        wp[:, B["head"]:B["head"] + 1] += wp[:, B["eyeL"]:].sum(1, keepdims=True); wp[:, B["eyeL"]:] = 0; wp /= wp.sum(1, keepdims=True)
        wf = np.clip((WF[P["refs"]] * P["w"][..., None]).sum(1), 0, None); wf /= wf.sum(1, keepdims=True)
        add(name, ids, f, src=lambda k: wp[ids] if k == "w" else wf[ids] if k == "wf" else fit_proxy(P, VB[k], 1)[ids], lod=lod, err=(0, .015, .04))
    for key, P in prox.items():
        comp = components(P["F"], len(P["refs"])); cf = comp[P["F"][:, 0]]; Pn = fit_proxy(P, V0, 1)
        if key == "shoe": garment("shoe", P, np.ones(len(cf), bool), (1, .55, .2)); continue
        ups = np.array([Pn[P["F"][cf == c]][..., 1].max() for c in cf]) if len(set(cf)) < 12 else None
        top = ups > 1.2
        garment(key, P, ~top if key == "pants" else top, (1, .6, .25))

    # ── 5. Ombres de contact (occlusion ambiante) sur le corps habillé d'un t-shirt et d'un pantalon ──
    rng = np.random.default_rng(7); N = 96; g = rng.normal(size=(N, 3)); dirs = g / np.linalg.norm(g, axis=1, keepdims=True)
    def normals(P, T, ids=None):
        n = np.zeros_like(P); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        for i in range(3): np.add.at(n, T[:, i], fn)
        key = np.round(P * 5e3).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); s = np.zeros((inv.max() + 1, 3)); np.add.at(s, inv.ravel(), n); n = s[inv.ravel()]
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    occl = {"skin": ["head", "arms", "legs"], "cloth": ["head", "arms", "long", "pants", "shoe"]}
    scenes = {}
    for k, names in occl.items():
        vs, fs, o = [], [], 0
        for n in names: p = meshes[n]["pos"]["normal"]; t = meshes[n]["tri"][0].reshape(-1, 3); vs.append(p); fs.append(t + o); o += len(p)
        scenes[k] = trimesh.Trimesh(np.concatenate(vs), np.concatenate(fs), process=False)
    for n, m in meshes.items():
        P = m["pos"]["normal"]; T = m["tri"][0].reshape(-1, 3); nn = normals(P, T); sc = scenes["skin" if n in ("head", "arms", "legs", "teeth", "lash") else "cloth"]
        occ = np.zeros(len(P)); tot = np.zeros(len(P)); reach = .10 if n in ("head", "teeth", "lash") else .22
        for d in dirs:
            c = nn @ d; ok = np.where(c > .05)[0]
            if not len(ok): continue
            org = P[ok] + nn[ok] * .0025; loc, ray, _ = sc.ray.intersects_location(org, np.tile(d, (len(ok), 1)), multiple_hits=False)
            dist = np.full(len(ok), 9.); dist[ray] = np.linalg.norm(loc - org[ray], axis=1)
            tot[ok] += c[ok]; occ[ok] += c[ok] * np.clip(1 - dist / reach, 0, 1)
        m["ao"] = np.clip(1 - 1.15 * occ / np.maximum(tot, 1e-6), 0, 1)

    # ── 6. Texture de détail de la peau (rapport à la teinte moyenne) : tête seule ──
    im = Image.open(f"{a.assets}/textures/skin_middleage_caucasian_male_bare.jpg").convert("RGB"); w0, h0 = im.size
    uv = meshes["head"]["uv"]; u0, v0 = uv.min(0) - .004; u1, v1 = uv.max(0) + .004
    crop = im.crop((int(u0 * w0), int((1 - v1) * h0), int(u1 * w0), int((1 - v0) * h0))).resize((512, 1024), Image.LANCZOS)
    x = (np.asarray(crop) / 255.0) ** 2.2; med = np.median(x.reshape(-1, 3), axis=0); ratio = np.clip(x / med, 0, 2) / 2
    ratio[-10:, -10:] = .5  # texel neutre (vêtements, bras...)
    Image.fromarray((ratio * 255).round().astype(np.uint8)).save(f"{a.out}/skin-detail.jpg", quality=84, subsampling=0)
    meshes["head"]["uv"] = (uv - [u0, v0]) / [u1 - u0, v1 - v0]
    # masque des lèvres (texture MPFB)
    lm = np.asarray(Image.open(f"{a.mpfb}/textures/mpfb_lips.jpg").convert("L")) / 255.0
    lips = lm[np.clip(((1 - uv[:, 1]) * lm.shape[0]).astype(int), 0, lm.shape[0] - 1), np.clip((uv[:, 0] * lm.shape[1]).astype(int), 0, lm.shape[1] - 1)]
    ears = np.isin(meshes["head"]["ids"], np.where(np.abs(mh.mix(both("ears/*-ear-scale-incr", 1))).sum(1) > .01)[0]).astype(float)

    # ── 6 bis. Cartes radiales : crâne (par forme de visage) et buste habillé (par morphologie) ──
    NT, NP, NA, NY = 96, 49, 64, 48
    def rays(P, T, o, d):
        loc, ray, _ = trimesh.Trimesh(P, T, process=False).ray.intersects_location(o, d, multiple_hits=True); r = np.full(len(d), np.nan)
        dist = np.linalg.norm(loc - o[ray], axis=1)
        for i, v in zip(ray, dist): r[i] = np.nanmax([r[i], v])
        return r
    def fill(g, wrap=True, it=60):
        for _ in range(it):
            if not np.isnan(g).any(): break
            nb = np.stack([np.roll(g, 1, 1), np.roll(g, -1, 1), np.vstack([g[:1], g[:-1]]), np.vstack([g[1:], g[-1:]])]); m_ = np.isnan(g)
            with np.errstate(all="ignore"): g = np.where(m_, np.nanmean(nb, 0), g)
        return np.nan_to_num(g, nan=np.nanmean(g))
    hm = meshes["head"]; Ph = hm["pos"]["normal"]; Th = hm["tri"][0].reshape(-1, 3); nk = hm["w"][:, [B["neck"], B["chest"]]].sum(1); Th = Th[(ears[Th].max(1) < .5) & (nk[Th].max(1) < .5)]
    SK = dict(C=[0, round(float(JR["eye"][1] - .016), 4), .05], S=[.56, .80, .74]); C_, S_ = np.array(SK["C"]), np.array(SK["S"])
    th, ph = np.meshgrid(np.linspace(-np.pi, np.pi, NT, endpoint=False), np.linspace(-np.pi / 2, np.pi / 2, NP))
    dd = np.stack([np.sin(th) * np.cos(ph), np.sin(ph), np.cos(th) * np.cos(ph)], -1).reshape(-1, 3)
    skull = {}
    for k in ["base"] + [f for f in FIELDS if f.startswith("face:")]:
        P = Ph + (fields[k][hm["ids"]] if k != "base" else 0)
        skull[k] = fill(rays((P - C_) / S_, Th, np.zeros_like(dd), dd).reshape(NP, NT))
    ymin, ymax = .80, 1.56; shell = {}
    for k in BUILDS:
        Pa, Ta, o = [], [], 0
        for n in ("long", "pants"):
            t = meshes[n]["tri"][0].reshape(-1, 3); ok = (meshes[n]["c"][t][:, :, 0].min(1) < .1); Pa.append(meshes[n]["pos"][k]); Ta.append(t[ok] + o); o += len(Pa[-1])
        Pa, Ta = np.concatenate(Pa), np.concatenate(Ta); yy = np.linspace(ymin, ymax, NY); aa = np.linspace(-np.pi, np.pi, NA, endpoint=False)
        zc = np.interp(yy, [.8, 1.1, 1.3, 1.45, 1.56], [-.03, -.012, -.02, -.02, .0])
        oo = np.repeat(np.stack([0 * yy, yy, zc], 1), NA, 0); da = np.tile(np.stack([np.sin(aa), 0 * aa, np.cos(aa)], 1), (NY, 1))
        shell[k] = (fill(rays(Pa, Ta, oo, da).reshape(NY, NA)), zc)

    # ── 7. Écriture ──
    blob, head = bytearray(), {"q": Q, "bones": BONES, "builds": list(BUILDS), "meshes": {}, "joints": {k: {n: [round(float(c), 5) for c in v] for n, v in J.items()} for k, J in JB.items()}, "fields": {}}
    def put(arr, dt):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(np.ascontiguousarray(arr).astype(dt).tobytes()); return [o, int(np.size(arr))]
    for n, m in meshes.items():
        P = m["pos"]["normal"]; w = m["w"]; o = np.argsort(-w, axis=1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww = ww / ww.sum(1, keepdims=True)
        wi = np.floor(ww * 255 + .5); wi[:, 0] += 255 - wi.sum(1); o[wi == 0] = 0
        used = np.unique(m["tri"][0]); assert len(used) == len(P)
        e = {"n": len(P), "pos": put(np.round(P * Q), "<i2"), "si": put(o, "u1"), "sw": put(wi, "u1"), "ao": put(np.round(m["ao"] * 255), "u1"),
             "arm": put(np.round(np.clip(m["c"][:, 0], -1, 3) * 10000), "<i2"), "leg": put(np.round(np.clip(m["c"][:, 1], -3, 3) * 10000), "<i2"),
             "idx": [put(l, "<u2") for l in m["tri"]], "d": {}}
        for k in BUILDS:
            if k == "normal": continue
            dv = m["pos"][k] - P; sc = max(float(np.abs(dv).max()), 1e-6) / 127; e["d"][k] = put(np.round(dv / sc), "i1") + [round(sc, 9)]
        if m["uv"] is not None: e["uv"] = put(np.round(np.clip(m["uv"], 0, 1) * 65535), "<u2"); e["lips"] = put(np.round(lips * 255), "u1"); e["ears"] = put(ears, "u1")
        head["meshes"][n] = e
    for k, d in fields.items():
        for n in ("head", "lash", "teeth"):
            dv = d[meshes[n]["ids"]]; mag = np.abs(dv).max(1); ii = np.where(mag > 3e-4)[0]
            if not len(ii): continue
            sc = float(np.abs(dv).max()) / 127
            head["fields"].setdefault(k, {})[n] = {"i": put(ii, "<u2"), "d": put(np.round(dv[ii] / sc), "i1"), "s": round(sc, 8)}
        eye = d[mh.group("helper-l-eye")].mean(0); head["fields"].setdefault(k, {})["eye"] = [round(float(c), 5) for c in eye]
    head["skull"] = dict(SK, nt=NT, np=NP, maps={k: put(np.round(np.clip(v, 0, .3) * 200000), "<u2") for k, v in skull.items()})
    head["shell"] = dict(y0=ymin, y1=ymax, ny=NY, na=NA, zc=[round(float(z), 4) for z in shell["normal"][1]], maps={k: put(np.round(np.clip(v[0], 0, .6) * 100000), "<u2") for k, v in shell.items()})
    hj = json.dumps(head, separators=(",", ":")).encode(); hj += b" " * (-len(hj) % 4)
    raw_ = struct.pack("<I", len(hj)) + hj + bytes(blob); gz = gzip.compress(raw_, 9)
    print("binaire", len(raw_), "gzip", len(gz))
    open(f"{a.out}/anatomy.data.js", "w").write("// Fichier GÉNÉRÉ par scripts/avatar/build_anatomy.py (sources MakeHuman/MPFB2, CC0 1.0) — ne pas modifier à la main.\nexport default \"" + base64.b64encode(raw_).decode() + "\";\n")


main()
