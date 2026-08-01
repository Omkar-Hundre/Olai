import sys
import os
import argparse
import json
import tqdm
from huggingface_hub import snapshot_download

def report_progress(status, progress, error=None):
    print(json.dumps({
        "status": status,
        "progress": progress,
        "error": error
    }))
    sys.stdout.flush()

class TqdmProgressUpdate(tqdm.tqdm):
    def update(self, n=1):
        super().update(n)
        if self.total and self.total > 0:
            percentage = int((self.n / self.total) * 100)
            report_progress("downloading", percentage)

# Monkey-patch tqdm in huggingface_hub so it uses our custom progress bar
import huggingface_hub.utils._tqdm as hf_tqdm
hf_tqdm.tqdm = TqdmProgressUpdate

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model_id", required=True)
    parser.add_argument("--storage_dir", required=True)
    args = parser.parse_args()

    model_dir = os.path.join(args.storage_dir, args.model_id.replace("/", "--"))
    os.makedirs(model_dir, exist_ok=True)

    try:
        report_progress("downloading", 0)
        # Using huggingface_hub to download
        path = snapshot_download(repo_id=args.model_id, local_dir=model_dir)
        report_progress("completed", 100)
    except Exception as e:
        report_progress("error", 0, str(e))

if __name__ == "__main__":
    main()
