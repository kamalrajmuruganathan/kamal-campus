#!/usr/bin/env python3
"""Images de l'appli mobile, fabriquées à partir de l'icône existante (app/assets/icon.png).

    python3 outils/stores/generer-images.py

Crée (ou remplace) :
  app/assets/splash-icon.png        logo « K » blanc sur fond transparent (écran de démarrage, expo-splash-screen)
  app/assets/adaptive-icon-fond.png fond dégradé de l'icône adaptative Android (même dégradé que l'icône iOS)
  app/assets/notification-icon.png  petite icône des notifications Android (96 × 96, blanc sur transparent)
Vérifie aussi que l'icône iOS fait 1024 × 1024 sans transparence (exigence d'Apple)
et que le « K » de l'icône adaptative reste dans la zone visible (cercle de 66 dp sur 108 dp).

Le dégradé de icon.png va en diagonale de #1f6feb (en haut à gauche) à #7a3fd4 (en bas à droite),
en passant par #4d57e0 au milieu : on le recalcule pour séparer le « K » blanc de son fond.
"""
from pathlib import Path
from PIL import Image

RACINE = Path(__file__).resolve().parents[2]
ASSETS = RACINE / 'app' / 'assets'
ARRETS = [(0.0, (0x1F, 0x6F, 0xEB)), (0.5, (0x4D, 0x57, 0xE0)), (1.0, (0x7A, 0x3F, 0xD4))]


def couleur_degrade(t):
    for (t0, c0), (t1, c1) in zip(ARRETS, ARRETS[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0)
            return tuple(round(a + (b - a) * u) for a, b in zip(c0, c1))
    return ARRETS[-1][1]


def fond_degrade(cote):
    im = Image.new('RGB', (cote, cote))
    px = im.load()
    n = 2 * (cote - 1)
    for y in range(cote):
        for x in range(cote):
            px[x, y] = couleur_degrade((x + y) / n)
    return im


def verifier_icone_ios():
    im = Image.open(ASSETS / 'icon.png')
    assert im.size == (1024, 1024), f'icon.png doit faire 1024 × 1024 (et non {im.size})'
    assert im.mode == 'RGB', f'icon.png ne doit pas avoir de couche de transparence (mode {im.mode})'
    # Le fond recalculé doit coller à l'icône (sinon le logo extrait serait faux).
    ref = fond_degrade(1024)
    for p in [(0, 0), (1023, 0), (0, 1023), (1023, 1023), (100, 900), (900, 100)]:
        ecart = max(abs(a - b) for a, b in zip(im.getpixel(p), ref.getpixel(p)))
        assert ecart <= 4, f'dégradé différent de icon.png au point {p} (écart {ecart})'
    return im


def logo_blanc(icone):
    """Sépare le « K » blanc du dégradé : alpha = part de blanc dans chaque pixel."""
    cote = icone.size[0]
    fond = fond_degrade(cote)
    alpha = Image.new('L', icone.size)
    pi, pf, pa = icone.load(), fond.load(), alpha.load()
    for y in range(cote):
        for x in range(cote):
            r, g, b = pi[x, y]
            fr, fg, fb = pf[x, y]
            # Canal le plus éloigné du blanc dans le fond = mesure la plus précise.
            a = min((r - fr) / (255 - fr), (g - fg) / (255 - fg)) if (fr < 250 and fg < 250) else 0
            pa[x, y] = max(0, min(255, round(a * 255)))
    logo = Image.new('RGBA', icone.size, (255, 255, 255, 0))
    logo.putalpha(alpha)
    return logo


def splash(icone):
    logo = logo_blanc(icone)
    boite = logo.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    k = logo.crop(boite)
    # Carré avec une marge de 12 % autour du « K », puis 1024 × 1024.
    cote = round(max(k.size) * 1.24)
    carre = Image.new('RGBA', (cote, cote), (255, 255, 255, 0))
    carre.paste(k, ((cote - k.size[0]) // 2, (cote - k.size[1]) // 2), k)
    carre = carre.resize((1024, 1024), Image.LANCZOS)
    carre.save(ASSETS / 'splash-icon.png', optimize=True)
    return carre


def icone_notification():
    # Android n'utilise que la transparence de cette icône : le « K » de l'icône adaptative, sans fond.
    im = Image.open(ASSETS / 'adaptive-icon.png')
    k = im.crop(im.getchannel('A').getbbox())
    cote = round(max(k.size) * 1.2)
    carre = Image.new('RGBA', (cote, cote), (255, 255, 255, 0))
    carre.paste(k, ((cote - k.size[0]) // 2, (cote - k.size[1]) // 2), k)
    carre.resize((96, 96), Image.LANCZOS).save(ASSETS / 'notification-icon.png', optimize=True)


def verifier_icone_adaptative():
    im = Image.open(ASSETS / 'adaptive-icon.png')
    assert im.size == (1024, 1024) and im.mode == 'RGBA'
    boite = im.getchannel('A').getbbox()
    rayon_max = 1024 * 33 / 108  # zone sûre : cercle de 66 dp de diamètre dans un calque de 108 dp
    coins = [(boite[0], boite[1]), (boite[2], boite[1]), (boite[0], boite[3]), (boite[2], boite[3])]
    loin = max(((x - 512) ** 2 + (y - 512) ** 2) ** 0.5 for x, y in coins)
    assert loin <= rayon_max, f'le logo sort de la zone sûre ({loin:.0f} px > {rayon_max:.0f} px)'
    return boite


def main():
    icone = verifier_icone_ios()
    print('✓ icon.png : 1024 × 1024, sans transparence')
    boite = verifier_icone_adaptative()
    print(f'✓ adaptive-icon.png : logo dans la zone sûre (boîte {boite})')
    fond_degrade(1024).save(ASSETS / 'adaptive-icon-fond.png', optimize=True)
    print('✓ adaptive-icon-fond.png : dégradé 1024 × 1024')
    icone_notification()
    print('✓ notification-icon.png : 96 × 96, blanc sur transparent')
    splash(icone)
    print('✓ splash-icon.png : logo blanc 1024 × 1024, fond transparent')


if __name__ == '__main__':
    main()
