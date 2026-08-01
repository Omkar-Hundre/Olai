"""
OLAI YOLO Runner (Object Detection)
=====================================
Input JSON:
  { "image_file": "/path/to/image.jpg", "model_size": "n"|"s"|"m", "confidence": 0.3 }

Output JSON:
  { "detections": [{ "label": "person", "confidence": 0.95, "bbox": [x1, y1, x2, y2] }] }
"""
import sys
import json
import os
import time

def main():
    input_data = json.loads(sys.stdin.read())
    image_file = input_data.get("image_file", "")
    model_size = input_data.get("model_size", "n")
    confidence = input_data.get("confidence", 0.3)

    if not image_file or not os.path.exists(image_file):
        print(json.dumps({"error": f"Image file not found: {image_file}"}))
        sys.exit(1)

    try:
        from ultralytics import YOLO

        start = time.time()

        model_name = f"yolov8{model_size}.pt"
        print(f"Loading YOLO model: {model_name}", file=sys.stderr)
        model = YOLO(model_name)

        results = model(image_file, conf=confidence)

        detections = []
        for r in results:
            for box in r.boxes:
                detections.append({
                    "label": r.names[int(box.cls[0])],
                    "confidence": round(float(box.conf[0]), 4),
                    "bbox": [round(float(x), 1) for x in box.xyxy[0].tolist()]
                })

        elapsed = time.time() - start

        output = {
            "detections": detections,
            "count": len(detections),
            "duration_seconds": round(elapsed, 2),
            "backend": "ultralytics"
        }

        print(json.dumps(output))

    except Exception as e:
        print(json.dumps({"error": str(e), "type": type(e).__name__}))
        sys.exit(1)

if __name__ == "__main__":
    main()
