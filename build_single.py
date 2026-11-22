import os, re

base_dir = r"C:\Users\parwez alam\Downloads\Case study PPTs\Case Study 4\toyjoy-inventory-deck"
index_path = os.path.join(base_dir, "index.html")
styles_path = os.path.join(base_dir, "styles.css")
app_path = os.path.join(base_dir, "app.js")
data_path = os.path.join(base_dir, "data.js")
echarts_path = os.path.join(base_dir, "lib", "echarts.min.js")
papaparse_path = os.path.join(base_dir, "lib", "papaparse.min.js")

out_path = os.path.join(base_dir, "toyjoy-inventory-deck-single.html")

with open(index_path, "r", encoding="utf-8") as f:
    html = f.read()

with open(styles_path, "r", encoding="utf-8") as f:
    css = f.read()

with open(app_path, "r", encoding="utf-8") as f:
    js_app = f.read()

with open(data_path, "r", encoding="utf-8") as f:
    js_data = f.read()

with open(echarts_path, "r", encoding="utf-8") as f:
    js_echarts = f.read()

with open(papaparse_path, "r", encoding="utf-8") as f:
    js_papaparse = f.read()

# Replace CSS link with inline style
html = html.replace('<link rel="stylesheet" href="styles.css">', f'<style>\n{css}\n</style>')

# Replace external scripts with inline scripts
script_block = f"""
<script>
{js_echarts}
</script>
<script>
{js_papaparse}
</script>
<script>
{js_data}
</script>
<script>
{js_app}
</script>
"""

# Remove script tags from bottom and header
html = re.sub(r'<script src="https://cdn.jsdelivr.net/[^"]+"></script>', '', html)
html = re.sub(r'<script>\s*// Offline local fallback[\s\S]*?<\/script>', '', html)
html = html.replace('<script src="data.js"></script>', '')
html = html.replace('<script src="app.js"></script>', script_block)

with open(out_path, "w", encoding="utf-8") as f:
    f.write(html)

print(f"Generated standalone single-file: {out_path} ({os.path.getsize(out_path)/1024:.1f} KB)")
