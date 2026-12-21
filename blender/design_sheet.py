# Susun render jadi satu lembar desain.
from PIL import Image, ImageDraw, ImageFont

D = 'D:/AI/StreamChat/blender/design/'
W, CW, CH = 1600, 400, 422
sheet = Image.new('RGB', (W, 130 + (CH + 70) * 2), '#fbf1e3')
g = ImageDraw.Draw(sheet)
font = lambda n, b=True: ImageFont.truetype('C:/Windows/Fonts/' + ('segoeuib.ttf' if b else 'segoeui.ttf'), n)
g.text((W / 2, 44), 'Kucing Jahe Belang', font=font(44), fill='#4a2418', anchor='mm')
g.text((W / 2, 92), 'gaya origami: 4 tampak dan 4 ekspresi', font=font(24, False), fill='#8a6a55', anchor='mm')
rows = [('tampak', ('depan', 'serong', 'samping', 'belakang')), ('wajah', ('normal', 'senang', 'sedih', 'tidur'))]
for r, (kind, names) in enumerate(rows):
    y = 130 + r * (CH + 70)
    for i, n in enumerate(names):
        x = i * CW
        g.rounded_rectangle((x + 10, y, x + CW - 10, y + CH + 56), 24, fill='#fffaf2', outline='#ead6ba', width=3)
        im = Image.open(f'{D}{kind}_{n}.png').convert('RGBA').resize((380, 401), Image.LANCZOS)
        sheet.paste(im, (x + 10, y + 8), im)
        label = {'serong': '3/4'}.get(n, n).capitalize()
        g.text((x + CW / 2, y + CH + 26), label, font=font(26), fill='#c9661f', anchor='mm')
sheet.save(D + 'lembar_desain.png')
print('ok')
