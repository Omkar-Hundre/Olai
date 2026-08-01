"""
OLAI Vision Runner (Image → Text / Classification)
====================================================
Input JSON:
  { "model_path": "/path/to/model", "image_file": "/path/to/image.jpg", "task": "caption"|"classify" }

Output JSON:
  { "text": "A dog sitting on grass", "labels": [...], "scores": [...] }
"""
import sys
import json
import os
import time

def caption_image(model_path, image_file):
    from transformers import BlipProcessor, BlipForConditionalGeneration
    from PIL import Image

    processor = BlipProcessor.from_pretrained(model_path)
    model = BlipForConditionalGeneration.from_pretrained(model_path)

    image = Image.open(image_file).convert("RGB")
    inputs = processor(images=image, return_tensors="pt")
    output_ids = model.generate(**inputs, max_new_tokens=100)
    caption = processor.decode(output_ids[0], skip_special_tokens=True)

    return {"text": caption}

def classify_image(model_path, image_file):
    from transformers import pipeline
    from PIL import Image

    classifier = pipeline("image-classification", model=model_path)
    image = Image.open(image_file)
    results = classifier(image)

    return {
        "labels": [r["label"] for r in results],
        "scores": [round(r["score"], 4) for r in results]
    }

def main():
    input_data = json.loads(sys.stdin.read())
    model_path = input_data.get("model_path", "")
    image_file = input_data.get("image_file", "")
    task = input_data.get("task", "caption")

    if not image_file or not os.path.exists(image_file):
        print(json.dumps({"error": f"Image file not found: {image_file}"}))
        sys.exit(1)

    try:
        start = time.time()

        if task == "classify":
            result = classify_image(model_path, image_file)
        else:
            result = caption_image(model_path, image_file)

        elapsed = time.time() - start
        result["duration_seconds"] = round(elapsed, 2)
        result["backend"] = "transformers"
        result["task"] = task

        print(json.dumps(result))

    except Exception as e:
        print(json.dumps({"error": str(e), "type": type(e).__name__}))
        sys.exit(1)

if __name__ == "__main__":
    main()
