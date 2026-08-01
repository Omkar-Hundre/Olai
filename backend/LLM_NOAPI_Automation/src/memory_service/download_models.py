import os
from huggingface_hub import hf_hub_download
from sentence_transformers import SentenceTransformer

MODEL_REPO = "bartowski/Llama-3.2-3B-Instruct-GGUF"
MODEL_FILE = "Llama-3.2-3B-Instruct-Q4_K_M.gguf"
LOCAL_DIR = os.path.join(os.path.dirname(__file__), "models")

def download_models():
    if not os.path.exists(LOCAL_DIR):
        os.makedirs(LOCAL_DIR)

    print(f"Downloading {MODEL_FILE} from {MODEL_REPO}...")
    try:
        hf_hub_download(repo_id=MODEL_REPO, filename=MODEL_FILE, local_dir=LOCAL_DIR)
        print("Llama model downloaded successfully.")
    except Exception as e:
        print(f"Error downloading Llama model: {e}")

    print("Downloading embedding model...")
    try:
        # This will download to the default cache, which is fine for sentence_transformers
        # We just want to ensure it's available offline
        model = SentenceTransformer('all-MiniLM-L6-v2')
        print("Embedding model downloaded successfully.")
    except Exception as e:
        print(f"Error downloading embedding model: {e}")

if __name__ == "__main__":
    download_models()
