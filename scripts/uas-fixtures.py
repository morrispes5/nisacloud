"""Generate synthetic teaching documents only. Never touches B2."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(".next/fixture-tools").resolve()))
from docx import Document
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from reportlab.pdfgen.canvas import Canvas
from PIL import Image, ImageDraw
import json

out=Path(".env.uat-files")
items=[]
for line in Path("spec/UAS_REQUIREMENTS.md").read_text(encoding="utf8").splitlines():
    if not line.startswith("| bucket-") or "optional fourth" in line: continue
    _,bucket,folder,name,_=map(str.strip,line.split("|"))
    path=out/bucket/folder/name
    if not path.resolve().is_relative_to(out.resolve()): raise ValueError()
    path.parent.mkdir(parents=True,exist_ok=True)
    title=path.stem.replace("_"," ")
    footer="NisaCloud   /   Simulasi UAS   /   Data sintetis"
    if name.endswith(".pdf"):
        c=Canvas(str(path),pagesize=(595,842),invariant=True)
        c.setTitle(title)
        c.setFillColorRGB(.25,.21,.79)
        c.rect(42,733,511,62,fill=1,stroke=0)
        c.setFillColorRGB(1,1,1)
        c.setFont("Helvetica-Bold",20)
        c.drawString(62,756,title)
        c.setFillColorRGB(.08,.12,.22)
        c.setFont("Helvetica",12)
        c.drawString(46,693,bucket+"   /   "+folder)
        content=["01   Penyimpanan objek dan struktur folder","02   Pengelolaan hak akses pengguna","03   Verifikasi unggahan dan pencarian berkas"]
        if name.startswith("Nilai"):content=["Mahasiswa simulasi     |     Nilai akhir","SIM-001                        |     88","SIM-002                        |     91"]
        for i,row in enumerate(content):
            c.drawString(46,628-i*36,row)
        c.drawString(46,50,footer)
        c.save()
    elif name.endswith(".docx"):
        d=Document()
        d.core_properties.author="NisaCloud"
        d.add_heading(title,0)
        d.add_paragraph(footer)
        for k,v in [("Kategori",bucket),("Folder",folder),("Referensi","SIM-2026-01"),("Keterangan","Dokumen latihan pengelolaan berkas akademik.")]:
            d.add_paragraph(k+" — "+v)
        d.save(path)
    elif name.endswith(".xlsx"):
        w=Workbook()
        w.properties.creator="NisaCloud"
        sheet=w.active
        sheet.title=title
        sheet.append(["Kode","Keterangan","Periode"])
        for i in range(1,6):sheet.append([f"SIM-{i:03}",title+" (simulasi)",2026])
        for cell in sheet[1]:
            cell.font=Font(bold=True,color="FFFFFF")
            cell.fill=PatternFill("solid",fgColor="4338CA")
        for col,width in zip("ABC",[18,44,15]):sheet.column_dimensions[col].width=width
        w.save(path)
    elif name.endswith(".jpg"):
        img=Image.new("RGB",(1200,675),"#eeedff")
        pen=ImageDraw.Draw(img)
        pen.rounded_rectangle((75,75,1125,600),24,fill="#4338ca")
        pen.text((130,180),"Dokumentasi Akademik",fill="white",font_size=64)
        pen.text((135,350),footer,fill="white",font_size=32)
        img.save(path,quality=90)
    else:raise ValueError()
    items.append(dict(bucket=bucket,folder=folder,name=name))
assert len(items)==15 and len({i["bucket"] for i in items})==5
(out/"manifest.json").write_text(json.dumps(items,indent=2))
print("Generated 15 synthetic documents in five groups")
sample=(out/"bucket-dosen/RPS/RPS_Cloud.pdf").read_bytes()
offset=sample.rindex(b"startxref")
(out/"boundary.pdf").write_bytes(sample[:offset]+b" "*(50_000_000-len(sample))+sample[offset:])
