from PIL import Image, ImageDraw, ImageFont

D = 'D:/AI/StreamChat/blender/design/'
COLS = [('a', 'A · Mochi', 'gemuk polos, mata titik'), ('b', 'B · Ramping', 'mirip kucing asli, mata hijau'), ('c', 'C · Origami', 'bidang-bidang tegas (low-poly)')]
CW, CH = 520, 550
sheet = Image.new('RGB', (CW * 3, 110 + CH * 2 + 20), '#fbf1e3')
g = ImageDraw.Draw(sheet)
font = lambda n, b=True: ImageFont.truetype('C:/Windows/Fonts/' + ('segoeuib.ttf' if b else 'segoeui.ttf'), n)
for i, (key, title, sub) in enumerate(COLS):
    x = i * CW
    g.rounded_rectangle((x + 10, 10, x + CW - 10, 110 + CH * 2 + 8), 28, fill='#fffaf2', outline='#ead6ba', width=3)
    g.text((x + CW / 2, 52), title, font=font(38), fill='#4a2418', anchor='mm')
    g.text((x + CW / 2, 94), sub, font=font(22, False), fill='#8a6a55', anchor='mm')
    for r, view in enumerate(('depan', 'serong')):
        im = Image.open(f'{D}gaya_{key}_{view}.png').convert('RGBA').resize((500, 528), Image.LANCZOS)
        sheet.paste(im, (x + 10, 120 + r * CH), im)
sheet.save(D + 'pilihan_gaya.png')
print('ok')
