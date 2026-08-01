import sys
import argparse
import json
from transformers import pipeline

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model_id", required=True)
    parser.add_argument("--task", required=True)
    parser.add_argument("--input", required=True)
    args = parser.parse_args()

    try:
        # Load local model
        pipe = pipeline(args.task, model=args.model_id)
        result = pipe(args.input)
        print(json.dumps({"success": True, "result": result}))
    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))

if __name__ == "__main__":
    main()
