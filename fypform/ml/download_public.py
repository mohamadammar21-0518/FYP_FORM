"""Download the original public UCI dataset; never accepts arbitrary archive paths."""
from pathlib import Path
import urllib.request,zipfile,io
url='https://archive.ics.uci.edu/static/public/697/predict+students+dropout+and+academic+success.zip'
with urllib.request.urlopen(url,timeout=60) as response: data=response.read()
with zipfile.ZipFile(io.BytesIO(data)) as archive: csv=archive.read('data.csv')
folder=Path(__file__).parent/'data/uci697';folder.mkdir(parents=True,exist_ok=True);(folder/'data.csv').write_bytes(csv)
print('Downloaded UCI 697 (CC BY 4.0). See PUBLIC_MODEL.md for attribution and limits.')
