# Compose la musique du site : tout est synthétisé ici, donc aucun droit à payer ni à demander.
# python composer.py phonk|piano sortie.mp3   (numpy, scipy, lameenc)
import sys, wave
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
SR = 44100
rng = np.random.default_rng(7)
quoi, sortie = sys.argv[1:3]
BPM, MESURES = (118, 32) if quoi == 'phonk' else (76, 16)
NOIRE = 60 / BPM; DC = NOIRE / 4
N = int(round(MESURES * 4 * NOIRE * SR))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
filtre = lambda x, f, t='low', o=2: sosfilt(butter(o, f, t, fs=SR, output='sos'), x)
def temps(d): return np.arange(int(d * SR)) / SR
def env(t, a, d): return np.minimum(1, t / a) * np.exp(-t / d)
def fin(x, d=.008): k = int(d * SR); x = x.copy(); x[-k:] *= np.linspace(1, 0, k); return x
class Piste:
    """Une piste en boucle : ce qui dépasse la fin revient au début."""
    def __init__(s): s.b = np.zeros((2, N))
    def pose(s, x, quand, gain=1., pan=0.):
        i = (int(quand * SR) + np.arange(len(x))) % N
        a = (pan + 1) * np.pi / 4
        np.add.at(s.b[0], i, x * gain * np.cos(a) * 1.414); np.add.at(s.b[1], i, x * gain * np.sin(a) * 1.414)
def boucle(b, f):          # filtre sans rupture au raccord
    k = SR; return np.stack([f(np.r_[c[-k:], c])[k:] for c in b])
def reverb(b, duree, clair):
    t = temps(duree * 1.4); r = []
    for c in b:
        h = filtre(filtre(rng.standard_normal(len(t)) * np.exp(-t * 5 / duree), clair), 250, 'high')
        h[:int(.018 * SR)] = 0; h /= np.sqrt((h ** 2).sum())
        r.append(np.fft.irfft(np.fft.rfft(c) * np.fft.rfft(h, N), N))
    return np.stack(r)
def echo(b, d, n, retour):
    r = np.zeros_like(b)
    for i in range(1, n + 1): r += np.roll(b[::-1] if i % 2 else b, int(d * i * SR), axis=1) * retour ** i
    return r

def cloche(m, force):      # cowbell façon 808, accordée
    t = temps(.42); f = hz(m); carre = lambda k: sum(np.sin(2 * np.pi * f * k * h * t) / h for h in (1, 3, 5, 7) if f * k * h < 15000)
    x = carre(1) + .72 * carre(1.482)
    return fin(filtre(x, [max(200, f * .7), min(9000, f * 6)], 'band') * (.75 * env(t, .001, .035) + .4 * env(t, .001, .13))) * force * .42
def grosse():
    t = temps(.34); ph = 2 * np.pi * np.cumsum(47 + 120 * np.exp(-t / .024)) / SR
    return fin(np.tanh(1.7 * np.sin(ph) * env(t, .001, .13)) + .12 * rng.standard_normal(len(t)) * np.exp(-t / .003))
def basse(m, d):           # 808 saturée juste ce qu'il faut
    t = temps(d); f = hz(m); ph = 2 * np.pi * np.cumsum(f * (1 + .5 * np.exp(-t / .012))) / SR
    return fin(filtre(np.tanh(2.3 * np.sin(ph) + .25 * np.sin(2 * ph)) * np.minimum(1, t / .004) * np.exp(-t / .55), 1400), .02)
def clap():
    t = temps(.26); e = sum(np.where(t > d, np.exp(-(t - d) / .007), 0) for d in (0, .011, .022)) * .6 + np.where(t > .03, np.exp(-(t - .03) / .055), 0)
    return fin(filtre(rng.standard_normal(len(t)), [900, 6500], 'band') * e)
def charley(d): t = temps(d * 5); return fin(filtre(rng.standard_normal(len(t)), 7500, 'high') * env(t, .001, d))
def rhodes(m, d, v):
    t = temps(d); f = hz(m); mod = np.sin(2 * np.pi * f * t) * (1.1 * v * np.exp(-t / .5) + .15) + .25 * v * np.sin(2 * np.pi * f * 14 * t) * np.exp(-t / .05)
    return fin(np.sin(2 * np.pi * f * t + mod) * env(t, .006, 1.1), .06) * v
def guitare(ms):           # petit accord funk étouffé
    t = temps(.11); x = sum(np.sin(2 * np.pi * hz(m) * h * t + m) / h ** 1.1 for m in ms for h in range(1, 9))
    return fin(filtre(x, [500, 4200], 'band') * env(t, .002, .035))
def piano(m, d, v):
    t = temps(d); f = hz(m); x = np.zeros(len(t))
    for h in range(1, 13):
        fh = f * h * np.sqrt(1 + .0004 * h * h)
        if fh > 9000: break
        for det in (-.35, .3): x += np.sin(2 * np.pi * (fh + det * h * .4) * t + h) * np.exp(-h * (1.15 - .55 * v)) * np.exp(-t * (.55 + .32 * h) * (f / 260) ** .5)
    x += filtre(rng.standard_normal(len(t)), 900) * np.exp(-t / .012) * .12
    return fin(x * np.minimum(1, t / .003), .25) * v * 1.6

def phonk():
    cl, gr, ba, pe, ac, gu = (Piste() for _ in range(6)); swing = lambda p: p * DC + (DC * .13 if p % 2 else 0)
    accords = [[53, 60, 63, 67, 68], [49, 60, 63, 65, 68], [56, 60, 63, 67, 70], [51, 58, 62, 65, 67]]    # Fm9, Réb7M, Lab7M, Mib
    fond = [29, 25, 32, 27]
    motif = {0: [(0, 77), (3, 77), (6, 80), (8, 79), (11, 75), (14, 77)], 1: [(0, 77), (3, 77), (6, 72), (8, 75), (10, 72), (12, 68), (14, 70)],
             2: [(0, 75), (3, 75), (6, 79), (8, 80), (11, 79), (14, 75)], 3: [(0, 79), (3, 77), (6, 75), (8, 70), (11, 72), (14, 75)]}
    kick = []
    for m in range(MESURES):
        t0 = m * 4 * NOIRE; a = m % 4; plein = 8 <= m < 16 or 20 <= m < 28; leger = 4 <= m < 8; calme = 16 <= m < 20
        for p, n in motif[a]:
            f = 1. if plein else .62; cl.pose(cloche(n - (12 if calme else 0), f * (1 if p in (0, 6, 8) else .75)), t0 + swing(p), 1, -.12 + .24 * (p % 4 == 0))
            if 24 <= m < 28 and p % 3 == 0: cl.pose(cloche(n + 12, .28), t0 + swing(p), 1, .4)
        for n in accords[a]: ac.pose(rhodes(n, NOIRE * 3.9, .5), t0, .2, (n - 61) / 26); 
        for n in accords[a][1:]: ac.pose(rhodes(n, NOIRE * 1.2, .38), t0 + swing(10), .16, (n - 61) / 26)
        if plein or leger:
            for p in (0, 4, 8, 12): gr.pose(grosse(), t0 + p * DC, .95 if plein else .7); kick.append(t0 + p * DC)
            for p, o, d in ((0, 0, .34), (3, 0, .22), (6, 12, .16), (8, 0, .3), (11, 0, .2), (14, 7 if a != 1 else 12, .2)):
                ba.pose(basse(fond[a] + 12 * (fond[a] < 28) + o, d + .1), t0 + swing(p), .62 if plein else .4)
            for p in range(2, 16, 4): pe.pose(charley(.055), t0 + swing(p), .3, .2)
        if plein:
            for p in (4, 12): pe.pose(clap(), t0 + p * DC, .5)
            for p in range(16): pe.pose(charley(.014), t0 + swing(p), .17 if p % 2 == 0 else .10, -.25)
            for p in (2, 5, 10, 13): gu.pose(guitare([n + 12 for n in accords[a][1:4]]), t0 + swing(p), .10, .55)
        if m in (7, 15, 27): 
            for p in (12, 13, 14, 15): pe.pose(clap(), t0 + p * DC, .18 + .08 * (p - 12))
    # les accords s'effacent un peu à chaque coup de grosse caisse
    duc = np.ones(N); 
    for k in kick:
        t = temps(NOIRE * .8); i = (int(k * SR) + np.arange(len(t))) % N; duc[i] = np.minimum(duc[i], 1 - .55 * np.exp(-t / .11))
    c = boucle(cl.b, lambda x: filtre(x, 6500)); r = reverb(c * .5 + ac.b * .5 + gu.b * .6 + pe.b * .12, 1.7, 5200)
    souffle = boucle(rng.standard_normal((2, N)), lambda x: filtre(x, [1500, 6000], 'band')) * .0035
    return gr.b * .50 + ba.b * duc * .38 + (c * .95 + echo(c, DC * 3, 3, .32) * .75) * (.4 + .6 * duc) + ac.b * duc * 1.15 + gu.b * 1.5 + pe.b * .95 + r * .8 * duc + souffle

def classique():
    pi = Piste(); acc = [[41, 48, 53, 56, 60], [37, 44, 53, 56, 60], [44, 51, 56, 60, 63], [39, 46, 55, 58, 63]]
    chant = [[(0, 72), (3, 75), (4, 77)], [(0, 80), (2, 77), (6, 75)], [(0, 72), (3, 75), (4, 79)], [(0, 77), (2, 75), (6, 70)],
             [(0, 68), (3, 72), (4, 77)], [(0, 84), (3, 80), (6, 77)], [(0, 79), (2, 75), (5, 72)], [(0, 74), (4, 75), (6, 70)]]
    for m in range(MESURES):
        t0 = m * 4 * NOIRE; a = acc[m % 4]
        for i, k in enumerate((0, 1, 2, 3, 4, 3, 2, 1)): pi.pose(piano(a[k], 3.2, .30 + .08 * (i == 0) + rng.uniform(-.02, .02)), t0 + i * NOIRE / 2 + rng.uniform(0, .012), .8, (a[k] - 60) / 40)
        if m >= 2:
            for p, n in chant[m % 8]: pi.pose(piano(n, 3.6, .52 + rng.uniform(-.03, .03)), t0 + p * NOIRE / 2 + .008, .9, (n - 66) / 40)
    return boucle(pi.b, lambda x: filtre(x, 5200)) + reverb(pi.b, 2.8, 4200) * .55

x = phonk() if quoi == 'phonk' else classique()
x = boucle(x, lambda c: filtre(c, 28, 'high')); x /= np.percentile(np.abs(x), 99.9)
x = np.tanh(x * 1.05) / np.tanh(1.05) * .80
rms = 20 * np.log10(np.sqrt((x ** 2).mean())); saut = np.abs(x[:, 0] - x[:, -1]).max()
print(quoi, f'{N / SR:.3f} s, crête {np.abs(x).max():.2f}, niveau {rms:.1f} dB, saut au raccord {saut:.4f}, zone normale {np.abs(np.diff(x)).max():.3f}')
# marge avant et après : le lecteur boucle à l'intérieur, le format mp3 n'ajoute alors aucun blanc
g = int(.2 * SR); y = np.c_[x[:, -g:], x, x[:, :g]]
pcm = (y.T * 32767).astype('<i2')
if sortie.endswith('.wav'):
    with wave.open(sortie, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
else:
    import lameenc
    e = lameenc.Encoder(); e.set_bit_rate(128); e.set_in_sample_rate(SR); e.set_channels(2); e.set_quality(2)
    open(sortie, 'wb').write(bytes(e.encode(pcm.tobytes())) + bytes(e.flush()))
