"""
OLAI Text Generation Runner (llama-cpp-python)
==============================================
Reads JSON from stdin, runs inference via llama-cpp, outputs JSON to stdout.

Input JSON:
  { "model_path": "/path/to/model.gguf", "prompt": "...", "max_tokens": 512, "temperature": 0.7 }

Output JSON:
  { "text": "generated response", "tokens_used": 150, "model": "model_name" }
"""
import sys
import json
import os
import time

def main():
    # Read input from stdin
    input_data = json.loads(sys.stdin.read())
    model_path = input_data.get("model_path", "")
    prompt = input_data.get("prompt", "")
    max_tokens = input_data.get("max_tokens", 512)
    temperature = input_data.get("temperature", 0.7)
    system_prompt = input_data.get("system_prompt", "You are a helpful assistant.")

    if not model_path or not os.path.exists(model_path):
        print(json.dumps({"error": f"Model not found: {model_path}"}))
        sys.exit(1)

    try:
        from llama_cpp import Llama

        start = time.time()

        # Auto-detect GPU layers based on available VRAM
        n_gpu_layers = -1  # Offload all layers to GPU if available
        try:
            import torch
            if not torch.cuda.is_available():
                n_gpu_layers = 0  # CPU only
        except ImportError:
            n_gpu_layers = 0  # No torch = no CUDA

        llm = Llama(
            model_path=model_path,
            n_ctx=2048,
            n_gpu_layers=n_gpu_layers,
            verbose=False
        )

        response = llm.create_chat_completion(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt}
            ],
            max_tokens=max_tokens,
            temperature=temperature
        )

        elapsed = time.time() - start
        text = response["choices"][0]["message"]["content"]

        result = {
            "text": text,
            "tokens_used": response.get("usage", {}).get("total_tokens", 0),
            "model": os.path.basename(model_path),
            "duration_seconds": round(elapsed, 2),
            "backend": "llama-cpp"
        }

        print(json.dumps(result))

    except Exception as e:
        print(json.dumps({"error": str(e), "type": type(e).__name__}))
        sys.exit(1)

if __name__ == "__main__":
    main()
