"""
OLAI Image Generation Runner (Stable Diffusion)
=================================================
Input JSON:
  { "model_path": "/path/to/sd-model", "prompt": "...", "output_file": "/path/to/output.png",
    "width": 512, "height": 512, "steps": 4 }

Output JSON:
  { "output_file": "/path/to/output.png", "width": 512, "height": 512 }
"""
import sys
import json
import os
import time

def main():
    input_data = json.loads(sys.stdin.read())
    model_path = input_data.get("model_path", "stabilityai/sd-turbo")
    prompt = input_data.get("prompt", "")
    output_file = input_data.get("output_file", "generated.png")
    width = input_data.get("width", 512)
    height = input_data.get("height", 512)
    steps = input_data.get("steps", 4)
    negative_prompt = input_data.get("negative_prompt", "blurry, low quality, distorted")

    if not prompt:
        print(json.dumps({"error": "No prompt provided"}))
        sys.exit(1)

    try:
        import torch
        from diffusers import AutoPipelineForText2Image

        start = time.time()

        device = "cuda" if torch.cuda.is_available() else "cpu"
        dtype = torch.float16 if device == "cuda" else torch.float32

        print(f"Loading SD model: {model_path} on {device}", file=sys.stderr)
        pipe = AutoPipelineForText2Image.from_pretrained(
            model_path,
            torch_dtype=dtype,
            variant="fp16" if device == "cuda" else None
        ).to(device)

        # Enable memory optimizations
        if device == "cuda":
            try:
                pipe.enable_xformers_memory_efficient_attention()
            except Exception:
                pass

        image = pipe(
            prompt=prompt,
            negative_prompt=negative_prompt,
            num_inference_steps=steps,
            width=width,
            height=height,
            guidance_scale=0.0 if "turbo" in model_path.lower() else 7.5
        ).images[0]

        # Ensure output directory exists
        os.makedirs(os.path.dirname(os.path.abspath(output_file)), exist_ok=True)
        image.save(output_file)

        elapsed = time.time() - start

        output = {
            "output_file": os.path.abspath(output_file),
            "width": width,
            "height": height,
            "steps": steps,
            "duration_seconds": round(elapsed, 2),
            "backend": "diffusers",
            "device": device
        }

        print(json.dumps(output))

    except Exception as e:
        print(json.dumps({"error": str(e), "type": type(e).__name__}))
        sys.exit(1)

if __name__ == "__main__":
    main()
