"""Compatibility entry point. The Worker uses the same renderer."""
from pathlib import Path
import subprocess
import sys
subprocess.run(['node', Path(__file__).with_suffix('.mjs'), *sys.argv[1:]], check=True)
