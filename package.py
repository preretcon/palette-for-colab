"""Rebuild and zip the installable extension. Include only reviewed runtime files."""
from hashlib import sha256
import json
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from build import build, EXT, ROOT

RUNTIME = {
    "LICENSE", "manifest.json", "icon16.png", "icon32.png", "icon48.png", "icon128.png",
    "palette.js", "catalog.js", "preferences.js", "outputs.js", "frame.js",
    "notebook.js", "notebook.css", "worker.js", "connection.js",
    "popup.html", "popup.css", "popup.js",
}


def package():
    build()
    dist = ROOT / "dist"
    version = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))["version"]
    if version != json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]:
        raise ValueError("Match the package version to the extension manifest")
    if (EXT / "LICENSE").read_bytes() != (ROOT / "LICENSE").read_bytes():
        raise ValueError("Keep the license in the extension and project root identical")
    files = {path.name for path in EXT.iterdir() if not path.name.startswith(".")}
    if files != RUNTIME:
        raise ValueError(f"Review the runtime file list in package.py. Difference: {files ^ RUNTIME}")
    target = dist / f"Palette-for-Colab-{version}.zip"
    with ZipFile(target, "w") as archive:
        for name in sorted(RUNTIME):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, (EXT / name).read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(target) as archive:
        if archive.testzip() is not None or set(archive.namelist()) != RUNTIME:
            raise ValueError("Invalid extension archive")
    digest = sha256(target.read_bytes()).hexdigest()
    target.with_suffix(".zip.sha256").write_bytes(f"{digest}  {target.name}\n".encode())
    print(f"{target.name}  SHA-256 {digest}")


if __name__ == "__main__":
    package()
