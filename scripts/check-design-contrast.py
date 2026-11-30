"""Check Academy theme text and learner avatar foreground/background pairs."""
import re
from pathlib import Path

tokens = Path(__file__).resolve().parents[1].joinpath('tokens.css').read_text()
themes = {'light': {}, 'dark': {}}
for selector, declarations in re.findall(r'(:root(?:\[data-theme="?dark"?\])?)\s*\{([^}]+)\}', tokens):
    values = dict(re.findall(r'(--[\w-]+):\s*(#[0-9a-fA-F]+)', declarations))
    themes['dark' if 'dark' in selector else 'light'].update(values)


def luminance(color):
    digits = color[1:]
    if len(digits) == 3:
        digits = ''.join(c * 2 for c in digits)
    rgb = [int(digits[i:i+2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb]
    return sum(c * weight for c, weight in zip(linear, (.2126, .7152, .0722)))


for theme, values in themes.items():
    pairs = [(fg, bg) for fg in ('text-primary', 'text-muted', 'interactive', 'link')
             for bg in ('layer-00', 'layer-01', 'layer-02')]
    pairs += [('avatar-ink', 'learner-' + name) for name in ('sainath', 'bhavana', 'bhargavi')]
    for fg, bg in pairs:
        a, b = sorted(luminance(values['--' + name]) for name in (fg, bg))
        if (b + .05) / (a + .05) < 4.5:
            raise SystemExit(f'{theme}: {fg} on {bg} falls below 4.5:1')
    print(f'{theme}: {len(pairs)} text pairs passed')
